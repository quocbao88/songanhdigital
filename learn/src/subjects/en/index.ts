import type {Subject} from '../../engine/types';
import {enGuides} from './guide';
import {modules} from './modules';

export const english: Subject = {
  id: 'en',
  name: 'Tiếng Anh',
  icon: '🌏',
  lang: 'en',
  intro: 'Theo Our World 1 (National Geographic Learning) và đề cương của trường. Máy đọc to câu hỏi và câu trả lời; có thi thử nói với cô.',
  modules: modules.map((m) => ({...m, semester: m.semester ?? 1})),
  guides: enGuides,
};
