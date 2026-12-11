/**
 * Đề thi thử cuối kỳ: 10 câu trộn các chủ đề của cả học kỳ, bấm giờ, chấm theo thang điểm 10.
 * Làm một mạch, không có gợi ý từng bước. Hết giờ vẫn làm tiếp được (giờ chỉ để con quen nhịp thi).
 * Cuối bài có lời cô và danh sách câu sai (các câu sai tự vào thẻ ôn tập như mọi bài khác).
 */
import {useEffect, useState} from 'react';
import {Coach, missesOf} from './Coach';
import {Quiz} from './Quiz';
import type {ViewProps} from './types';
import type {SubjectId} from './types';

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.max(0, s) % 60).padStart(2, '0')}`;
const score10 = (score: number, total: number) => (Math.round((score / Math.max(1, total)) * 100) / 10).toString().replace('.', ',');

export function mockExam(subject: SubjectId, lang: 'vi' | 'en') {
  return function MockExam({module, record}: ViewProps) {
    const minutes = module.minutes ?? 30;
    const [t0, setT0] = useState(0);
    const [now, setNow] = useState(0);
    const [end, setEnd] = useState<number | null>(null);
    useEffect(() => {
      if (!t0 || end !== null) return;
      const id = setInterval(() => setNow(Date.now()), 500);
      return () => clearInterval(id);
    }, [t0, end]);

    if (!t0)
      return (
        <div className="card exam-intro">
          <div className="teacher-face" aria-hidden="true">
            📝
          </div>
          <h2>{module.title}</h2>
          <p className="muted">
            Đề gồm câu hỏi trộn các chủ đề của cả học kỳ, làm trong khoảng {minutes} phút, chấm theo thang điểm 10. Con làm một mạch, không có gợi ý. Bố mẹ ngồi cạnh nhưng
            để con tự làm nhé.
          </p>
          <button
            className="btn btn-primary big-btn"
            onClick={() => {
              setT0(Date.now());
              setNow(Date.now());
            }}
          >
            Bắt đầu làm bài
          </button>
        </div>
      );

    const used = Math.round(((end ?? now) - t0) / 1000);
    const left = minutes * 60 - used;
    return (
      <div className="mock">
        {end === null && (
          <p className={`mock-clock${left < 0 ? ' over' : ''}`} aria-live="off">
            ⏱ {left >= 0 ? `Còn ${mmss(left)}` : `Quá giờ ${mmss(-left)}, con cứ làm nốt nhé`}
          </p>
        )}
        <Quiz
          key={t0}
          subject={subject}
          lang={lang}
          make={module.make!}
          onFinish={(answers, score) => {
            setEnd(Date.now());
            record(answers, score, answers.length);
          }}
          endExtra={(answers, score) => (
            <>
              <p className="big mock-score">
                Điểm: {score10(score, answers.length)}/10 <span className="muted">· {mmss(used)} phút</span>
              </p>
              <Coach facts={{subject, title: module.title, score, total: answers.length, wrong: missesOf(answers)}} />
            </>
          )}
        />
      </div>
    );
  };
}
