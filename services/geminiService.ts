import { GoogleGenAI, Chat, Part } from "@google/genai";
import { UploadedFile, TutorialTopic, QuizMessage } from "../types";

const apiKey = process.env.API_KEY || '';
const ai = new GoogleGenAI({ apiKey });

// Use gemini-3-pro-preview for complex reasoning tasks
const MODEL_NAME = 'gemini-3-pro-preview';

interface StartQuizParams {
  contextFiles: UploadedFile[];
}

interface StartQuizResult {
  session: QuizSession;
  initialMessage: string;
}

interface TutorialResult {
  session: QuizSession;
  initialMessage: string;
  infographic?: string;
}

export interface CircuitAnalysisResult {
  explanation: string;
  plotType: 'TRANSIENT' | 'AC' | 'DC' | 'NONE';
  dataPoints?: { t: number; v: number; i: number }[];
  y1Label?: string;
  y2Label?: string;
}

export class QuizSession {
  private chat: Chat;

  constructor(chat: Chat) {
    this.chat = chat;
  }

  async sendMessage(text: string, attachments: UploadedFile[] = []): Promise<string> {
    const parts: Part[] = [{ text }];

    attachments.forEach(file => {
      // Remove data URL prefix if present for raw base64
      const base64Data = file.data.split(',')[1] || file.data;
      parts.push({
        inlineData: {
          mimeType: file.type,
          data: base64Data
        }
      });
    });

    try {
      const response = await this.chat.sendMessage({
        message: parts
      });
      return response.text || "I couldn't generate a response.";
    } catch (error) {
      console.error("Gemini API Error:", error);
      return "Error communicating with the AI tutor. Please check your connection or API key.";
    }
  }
}

export const startQuizSession = async ({ contextFiles }: StartQuizParams): Promise<StartQuizResult> => {
  // Initialize chat with system instructions
  const systemInstruction = `
    You are an expert Physics II tutor. Your goal is to help students learn through active recall and problem-solving.
    
    BEHAVIOR:
    1. You will be provided with PDF context documents. Use these as your primary source of truth.
    2. Start by generating a multiple-choice question relevant to the uploaded context.
    3. The student will answer, potentially uploading an image of their handwritten work or a text explanation.
    4. You must GRADE the answer.
    5. If the answer is WRONG: Do not just give the solution. Provide a hint, point out the specific error in their reasoning (if provided), or ask a guiding question to steer them.
    6. If the answer is RIGHT: Confirm it, briefly explain why, and ask if they are ready for the next question.
    7. Use LaTeX formatting for math equations (e.g., $V = IR$).
    
    TONE: Encouraging, academic, precise, yet accessible.
  `;

  const chat = ai.chats.create({
    model: MODEL_NAME,
    config: {
      systemInstruction,
    },
  });

  let initialMessage = "";

  // Hydrate context and get first question immediately
  if (contextFiles.length > 0) {
    const parts: Part[] = [{ text: "Here are the reference materials for this session. Please analyze them and then generate the first Multiple Choice Question based on these topics." }];
    
    contextFiles.forEach(file => {
       const base64Data = file.data.split(',')[1] || file.data;
       parts.push({
         inlineData: {
           mimeType: file.type,
           data: base64Data
         }
       });
    });

    try {
      const response = await chat.sendMessage({
        message: parts
      });
      initialMessage = response.text || "I have analyzed the documents. Ready for the first question?";
    } catch (e) {
      console.error("Error sending context:", e);
      initialMessage = "I encountered an error analyzing the documents. We can still proceed with general Physics II questions.";
    }

  } else {
    // No context provided, just start general Physics II
    try {
      const response = await chat.sendMessage({
        message: [{ text: "I don't have specific context files, so please generate a standard Physics II problem (e.g., Electrostatics, Circuits, or Magnetism)." }]
      });
      initialMessage = response.text || "Ready to start Physics II quiz.";
    } catch (e) {
      console.error("Error starting chat:", e);
      initialMessage = "Error starting session.";
    }
  }

  return { session: new QuizSession(chat), initialMessage };
};

export const analyzeCircuit = async (file: UploadedFile, prompt: string): Promise<CircuitAnalysisResult> => {
  const parts: Part[] = [
    { 
      text: `Analyze this circuit image. ${prompt}. 
      
      Output a JSON object with this exact schema:
      {
        "explanation": "Markdown text explaining the solution, steps, and final equations.",
        "plotType": "TRANSIENT" | "AC" | "DC" | "NONE",
        "y1Label": "Label for first curve (e.g., Voltage V_c)",
        "y2Label": "Label for second curve (e.g., Current I)",
        "dataPoints": [
           { "t": number, "v": number, "i": number }
        ]
      }

      If it is a transient (RC/RL/RLC) or AC circuit, calculate 100 data points for 'dataPoints' over a relevant time interval (e.g., 5 time constants or 2 periods) to visualize the response.
      'v' should be the primary voltage of interest, 'i' should be the current.
      `
    },
    {
      inlineData: {
        mimeType: file.type,
        data: file.data.split(',')[1] || file.data
      }
    }
  ];

  try {
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: { parts },
      config: {
        responseMimeType: 'application/json'
      }
    });
    
    const text = response.text || "{}";
    return JSON.parse(text) as CircuitAnalysisResult;
  } catch (e) {
    console.error("Circuit Analysis Error:", e);
    return {
      explanation: "Failed to analyze circuit. Please try again.",
      plotType: 'NONE'
    };
  }
};

export const generateStudyTopics = async (files: UploadedFile[]): Promise<TutorialTopic[]> => {
  const parts: Part[] = [
    { text: `Analyze the following course documents. List 4-6 specific key topics or concepts covered in these files that a student should learn.
    Return a JSON array of objects with 'id', 'title', 'description', and 'prompt' (a prompt to teach this topic).` 
    }
  ];

  files.forEach(file => {
    parts.push({
      inlineData: {
        mimeType: file.type,
        data: file.data.split(',')[1] || file.data
      }
    });
  });

  try {
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: { parts },
      config: {
        responseMimeType: 'application/json',
      }
    });

    const text = response.text || "[]";
    return JSON.parse(text) as TutorialTopic[];
  } catch (e) {
    console.error("Topic Generation Error", e);
    return [];
  }
};

export const generateTutorial = async (topicPrompt: string, contextFiles: UploadedFile[] = []): Promise<TutorialResult> => {
  const systemInstruction = `
    You are an expert Physics II professor.
    Your task is to teach a specific topic to a student based on the context provided (if any).
    
    Structure:
    1. Provide a clear, concise, but comprehensive explanation of the topic.
    2. Use Markdown for formatting and LaTeX for math (e.g., $\\oint E \\cdot dA$). Make important equations BOLD.
    3. Include 2-3 key equations and a conceptual example.
    4. VISUALIZATION: At the end of your response, you MUST provide a simple <svg> code block (no markdown ticks around it, just the <svg>...</svg> raw text) that visually explains the concept (e.g., field lines, a circuit diagram, or a graph). Keep the SVG simple (viewBox 0 0 300 200) with dark mode friendly colors (stroke="#e2e8f0").
    5. AFTER the explanation and SVG, ask the student a conceptual question to check their understanding.
    
    SEPARATION:
    Put a unique separator "---SVG_START---" before the SVG and "---SVG_END---" after the SVG so I can parse it.
  `;

  const chat = ai.chats.create({
    model: MODEL_NAME,
    config: { systemInstruction },
  });

  const parts: Part[] = [];
  
  // Inject context if available
  if (contextFiles.length > 0) {
    parts.push({ text: "Use these documents as the primary reference material for the tutorial:" });
    contextFiles.forEach(file => {
      parts.push({
        inlineData: {
          mimeType: file.type,
          data: file.data.split(',')[1] || file.data
        }
      });
    });
    parts.push({ text: `Now, teach me about: ${topicPrompt}` });
  } else {
    parts.push({ text: `Teach me about: ${topicPrompt}` });
  }

  try {
    const response = await chat.sendMessage({
      message: parts
    });
    
    let fullText = response.text || "Here is the tutorial.";
    let infographic = undefined;

    // Parse SVG out of the text
    if (fullText.includes("---SVG_START---")) {
        const parts = fullText.split("---SVG_START---");
        const mainText = parts[0];
        const rest = parts[1];
        if (rest.includes("---SVG_END---")) {
            const svgParts = rest.split("---SVG_END---");
            infographic = svgParts[0].trim();
            fullText = mainText + "\n" + svgParts[1];
        }
    }

    return { 
      session: new QuizSession(chat), 
      initialMessage: fullText,
      infographic
    };
  } catch (e) {
     return { 
       session: new QuizSession(chat), 
       initialMessage: "Error generating tutorial content." 
     };
  }
};