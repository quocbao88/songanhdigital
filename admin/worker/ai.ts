/**
 * Workers AI dùng chung cho admin và trang học, giữ trong hạn mức gói Free (10.000 neuron/ngày, tính theo ngày UTC).
 *
 * Mọi lời gọi AI phải qua spend(): kiểm tra hạn mức cả nhà và từng người trước, ghi sổ ai_usage, rồi mới gọi.
 * Hết hạn mức hay AI lỗi thì trả null; nơi gọi luôn có đường lui (nhận giọng của trình duyệt, câu soạn sẵn).
 * Số neuron là ước tính theo bảng giá công bố (12/2026), để dư 3.000 neuron/ngày bù sai số.
 */

export type AiEnv = {DB: D1Database; AI?: Ai};
export type Kind = 'speech' | 'llm';

/** Danh sách mô hình: đổi ở đây là đủ. LLM thử lần lượt từ trên xuống. */
export const MODELS = {
  speech: '@cf/openai/whisper-large-v3-turbo',
  llm: ['@cf/zai-org/glm-4.7-flash', '@cf/meta/llama-3.2-3b-instruct'],
};

/** Neuron mỗi phút âm thanh, và neuron cho mỗi triệu token vào / ra. */
const PRICE = {
  speechPerMin: 46.63,
  llm: {'@cf/zai-org/glm-4.7-flash': [5_500, 36_400], '@cf/meta/llama-3.2-3b-instruct': [4_625, 30_475]} as Record<string, [number, number]>,
};

/** Hạn mức mỗi ngày: cả nhà (neuron) và mỗi người (speech: neuron ≈ 20 phút; llm: số lượt). */
export const BUDGET = {
  speech: {family: 5_000, person: 20 * PRICE.speechPerMin},
  llm: {family: 2_000, personCalls: 40},
};

/** Neuron cho một phút Whisper (để đổi sổ hạn mức ra số phút luyện nói). */
export const SPEECH_NEURONS_PER_MIN = PRICE.speechPerMin;

export const aiDay = () => new Date().toISOString().slice(0, 10);

/** Giữ chỗ trong hạn mức. true = được gọi AI. */
export async function spend(env: AiEnv, userId: number, kind: Kind, neurons: number): Promise<boolean> {
  if (!env.AI) return false;
  const day = aiDay();
  const rows = await env.DB.prepare('SELECT user_id, neurons, calls FROM ai_usage WHERE day = ? AND kind = ?')
    .bind(day, kind)
    .all<{user_id: number; neurons: number; calls: number}>();
  const family = rows.results.reduce((s, r) => s + r.neurons, 0);
  const mine = rows.results.find((r) => r.user_id === userId);
  if (family + neurons > BUDGET[kind].family) return false;
  if (kind === 'speech' && (mine?.neurons ?? 0) + neurons > BUDGET.speech.person) return false;
  if (kind === 'llm' && (mine?.calls ?? 0) >= BUDGET.llm.personCalls) return false;
  await record(env, userId, kind, neurons, 1);
  return true;
}

/** Cộng (hoặc trừ, khi ước tính dư) vào sổ. */
export async function record(env: AiEnv, userId: number, kind: Kind, neurons: number, calls = 0) {
  await env.DB.prepare(
    `INSERT INTO ai_usage (day, user_id, kind, neurons, calls) VALUES (?1, ?2, ?3, ?4, ?5)
     ON CONFLICT(day, user_id, kind) DO UPDATE SET neurons = max(0, neurons + ?4), calls = calls + ?5`,
  )
    .bind(aiDay(), userId, kind, neurons, calls)
    .run();
}

/** Còn lại hôm nay cho một người: số giây nói, số lượt LLM. */
export async function remaining(env: AiEnv, userId: number) {
  if (!env.AI) return {speechSecs: 0, llmCalls: 0};
  const rows = await env.DB.prepare('SELECT user_id, kind, neurons, calls FROM ai_usage WHERE day = ?')
    .bind(aiDay())
    .all<{user_id: number; kind: Kind; neurons: number; calls: number}>();
  const sum = (k: Kind) => rows.results.filter((r) => r.kind === k).reduce((s, r) => s + r.neurons, 0);
  const mine = (k: Kind) => rows.results.find((r) => r.kind === k && r.user_id === userId);
  const speechN = Math.min(BUDGET.speech.family - sum('speech'), BUDGET.speech.person - (mine('speech')?.neurons ?? 0));
  const llmFamilyLeft = BUDGET.llm.family - sum('llm');
  return {
    speechSecs: Math.max(0, Math.floor((speechN / PRICE.speechPerMin) * 60)),
    llmCalls: llmFamilyLeft < 20 ? 0 : Math.max(0, BUDGET.llm.personCalls - (mine('llm')?.calls ?? 0)),
  };
}

type Runner = {run(model: string, input: unknown): Promise<unknown>};

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error('AI quá giờ')), ms))]);
}

/**
 * Nghe giọng: audio là WAV (16 kHz, mono, 16 bit) mã base64. prompt là câu bé cần nói/đọc, giúp Whisper nghe đúng từ.
 * Trả chữ nghe được, hoặc null khi hết hạn mức / lỗi.
 */
export async function transcribe(env: AiEnv, userId: number, audio: string, secs: number, language: 'en' | 'vi', prompt: string): Promise<string | null> {
  const est = (Math.max(1, secs) / 60) * PRICE.speechPerMin;
  if (!(await spend(env, userId, 'speech', est))) return null;
  try {
    const out = (await withTimeout((env.AI as unknown as Runner).run(MODELS.speech, {audio, language, initial_prompt: prompt}), 25_000)) as {text?: unknown};
    return typeof out?.text === 'string' ? out.text.trim().slice(0, 500) : null;
  } catch (e) {
    console.error('whisper', e);
    return null;
  }
}

export type Msg = {role: 'system' | 'user' | 'assistant'; content: string};

/** Đọc chữ trả về, chấp nhận cả kiểu {response} lẫn kiểu OpenAI {choices[0].message.content}. */
export function llmText(out: unknown): string | null {
  const o = out as {response?: unknown; choices?: {message?: {content?: unknown}}[]};
  const r = o?.response ?? o?.choices?.[0]?.message?.content;
  if (typeof r === 'string') return r;
  if (r && typeof r === 'object') return JSON.stringify(r);
  return null;
}

const tokens = (s: string) => Math.ceil(s.length / 3);

/**
 * Gọi LLM, thử lần lượt các mô hình trong MODELS.llm. Mỗi lần thử đều trừ hạn mức.
 * check: kiểm tra đầu ra (khuôn mẫu chặt); không đạt thì thử mô hình sau, hết thì null.
 */
export async function runLlm<T>(env: AiEnv, userId: number, messages: Msg[], maxTokens: number, check: (text: string) => T | null): Promise<T | null> {
  const inTok = tokens(messages.map((m) => m.content).join('\n'));
  for (const model of MODELS.llm) {
    const [pin, pout] = PRICE.llm[model] ?? [6_000, 40_000];
    const est = (inTok * pin + maxTokens * pout) / 1e6;
    if (!(await spend(env, userId, 'llm', est))) return null;
    try {
      const out = await withTimeout((env.AI as unknown as Runner).run(model, {messages, max_tokens: maxTokens, temperature: 0.4}), 20_000);
      // Có số token thật thì sửa lại sổ cho đúng.
      const u = (out as {usage?: {prompt_tokens?: number; completion_tokens?: number}})?.usage;
      if (u && Number.isFinite(u.prompt_tokens) && Number.isFinite(u.completion_tokens)) {
        const real = ((u.prompt_tokens ?? 0) * pin + (u.completion_tokens ?? 0) * pout) / 1e6;
        await record(env, userId, 'llm', real - est);
      }
      const text = llmText(out);
      const ok = text === null ? null : check(text);
      if (ok !== null) return ok;
    } catch (e) {
      console.error('llm', model, e);
    }
  }
  return null;
}

/** Lấy đối tượng JSON đầu tiên trong chữ trả về (mô hình hay kèm lời dẫn hoặc ```json). */
export function firstJson(text: string): Record<string, unknown> | null {
  const s = text.indexOf('{');
  const e = text.lastIndexOf('}');
  if (s < 0 || e <= s) return null;
  try {
    const v = JSON.parse(text.slice(s, e + 1));
    return v && typeof v === 'object' && !Array.isArray(v) ? v : null;
  } catch {
    return null;
  }
}

const VI_MARK = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i;

/**
 * Kiểm một câu tiếng Việt do AI viết (khuôn mẫu chặt): đúng độ dài, có dấu tiếng Việt, không link, không ký tự lạ,
 * không chữ Hán, và chỉ dùng những con số có trong dữ kiện. Không đạt thì null (dùng câu soạn sẵn).
 */
export function safeVi(v: unknown, facts: string, max: number): string | null {
  if (typeof v !== 'string') return null;
  const t = v.replace(/\s+/g, ' ').trim();
  if (t.length < 6 || t.length > max || !VI_MARK.test(t)) return null;
  if (/https?:|www\.|\.(com|vn|net)\b|[<>{}[\]`*#@\\|_~^$]|\p{Extended_Pictographic}|[぀-ヿ㐀-鿿가-힯]/iu.test(t)) return null;
  const known = new Set(facts.match(/\d+/g) ?? []);
  if ((t.match(/\d+/g) ?? []).some((n) => !known.has(n))) return null;
  return t;
}

/** Từ rất đơn giản mà cô Mia được dùng trong lời đáp, ngoài từ vựng của chủ đề đang nói. */
const EN_BASIC = new Set(
  `i you me my we he she it is am are do does like love want have can too also and very so nice good great cool wow yes no ok okay oh really thanks thank please try again say let's lets that this the a an what how well done job super fun favorite your name hello hi yummy pretty beautiful big small happy best same here there look see fine wonderful excellent perfect right correct awesome lovely me too one two three four five six seven eight nine ten`.split(' '),
);

const stem = (w: string) => (w.endsWith('ies') ? `${w.slice(0, -3)}y` : w.endsWith('es') ? w.slice(0, -2) : w.endsWith('s') ? w.slice(0, -1) : w);

/**
 * Kiểm một câu tiếng Anh cô Mia nói với bé: tối đa maxWords từ, chỉ chữ và dấu câu thường, và mọi từ đều
 * thuộc nhóm từ cho phép (từ rất đơn giản, từ vựng chủ đề, từ trong câu hỏi). Không đạt thì null (dùng câu soạn sẵn).
 */
export function safeEn(v: unknown, allowed: Set<string>, maxWords = 8): string | null {
  if (typeof v !== 'string') return null;
  const t = v.replace(/\s+/g, ' ').trim();
  if (t.length < 2 || t.length > 70 || !/^[A-Za-z' ,.!?’-]+$/.test(t)) return null;
  const words = t
    .toLowerCase()
    .replace(/’/g, "'")
    .replace(/[.,!?]/g, ' ')
    .split(' ')
    .filter(Boolean);
  if (!words.length || words.length > maxWords) return null;
  for (const w of words) {
    const base = w.replace(/'(s|m|re|ll|d)$/, '');
    if (!(EN_BASIC.has(w) || EN_BASIC.has(base) || allowed.has(w) || allowed.has(base) || allowed.has(stem(base)) || allowed.has(`${base}s`))) return null;
  }
  return t;
}
