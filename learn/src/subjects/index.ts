import type {SubjectId, Subject} from '../engine/types';
import {english} from './en';
import {math} from './math';
import {vietnamese} from './vi';

export const SUBJECTS: Subject[] = [vietnamese, math, english];
export const subjectById = (id: SubjectId) => SUBJECTS.find((s) => s.id === id)!;
