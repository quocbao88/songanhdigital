import type {Subject} from '../../engine/types';
import {Memory} from '../../engine/Memory';
import {readAloud} from '../../engine/ReadAloud';
import {Chat} from './Chat';
import {enGuides} from './guide';
import {modules} from './modules';
import {modules2} from './modules2';

const hk2Speaking = [
  {id: 'speaking-2', group: 'Speaking · Học kỳ II', title: 'Luyện nói theo Unit 5–9', icon: '🗣️', speaking: true, semester: 2 as const},
  {id: 'exam-2', group: 'Speaking · Học kỳ II', title: 'Thi thử nói với cô · Unit 5–9', icon: '👩‍🏫', exam: true, semester: 2 as const},
];

const chat = [
  {id: 'chat-1', group: 'Trò chuyện với cô Mia', title: 'Nói chuyện với cô Mia · Unit 1–4', icon: '💬', view: 'chat', semester: 1 as const},
  {id: 'chat-2', group: 'Trò chuyện với cô Mia', title: 'Nói chuyện với cô Mia · Unit 5–9', icon: '💬', view: 'chat', semester: 2 as const},
];

export const english: Subject = {
  id: 'en',
  name: 'Tiếng Anh',
  icon: '🌏',
  lang: 'en',
  intro: 'Theo Our World 1 (National Geographic Learning): học kỳ I Unit 1–4 theo đề cương của trường, học kỳ II Unit 5–9. Máy đọc to câu hỏi và câu trả lời; có nhại theo cô và thi thử nói với cô.',
  modules: [...modules.map((m) => ({...m, semester: m.semester ?? 1})), ...modules2, ...hk2Speaking, ...chat],
  views: {read: readAloud('en'), chat: Chat, memory: Memory},
  guides: enGuides,
};
