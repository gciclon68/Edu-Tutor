export interface UploadedFile {
  name: string;
  type: string;
  data: string; // Base64
}

export interface ContextFolder {
  id: string;
  name: string;
  files: UploadedFile[];
}

export enum AppMode {
  HOME = 'HOME',
  CONTEXT = 'CONTEXT',
  QUIZ = 'QUIZ',
  SIMULATION = 'SIMULATION',
  TUTORIAL = 'TUTORIAL',
  PROGRESS = 'PROGRESS',
}

export enum SimulationType {
  TRANSIENT = 'TRANSIENT',
  PHASOR = 'PHASOR',
  DC = 'DC',
}

export interface QuizMessage {
  role: 'user' | 'model';
  content: string;
  type?: 'question' | 'feedback' | 'grading';
  attachments?: UploadedFile[];
  infographic?: string; // SVG string
}

export interface CircuitParams {
  voltage: number;
  resistance: number;
  capacitance?: number;
  inductance?: number;
  frequency?: number;
}

export interface TutorialTopic {
  id: string;
  title: string;
  description: string;
  prompt: string;
}

export interface ProgressRecord {
  id: string;
  date: string;
  type: 'QUIZ' | 'TUTORIAL';
  topic: string;
  score?: number; // 0-100
  feedback: string; // Brief summary
}