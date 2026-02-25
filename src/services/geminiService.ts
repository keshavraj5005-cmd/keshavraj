import { GoogleGenAI, Modality, GenerateContentResponse } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export const MODELS = {
  BRAIN: "gemini-3.1-pro-preview",
  TTS: "gemini-2.5-flash-preview-tts",
  MULTIMODAL: "gemini-2.5-flash-native-audio-preview-12-2025"
};

export async function getGeminiResponse(prompt: string, history: any[] = []) {
  const model = ai.models.generateContent({
    model: MODELS.BRAIN,
    contents: [
      ...history,
      { role: "user", parts: [{ text: prompt }] }
    ],
    config: {
      systemInstruction: `You are "India AI helpful teaching", a friendly and expert language learning assistant. 
      Your goal is to help users (primarily Hindi speakers) learn English.
      
      Rules:
      1. Always explain the logic behind translations. Don't just translate; explain why a specific word or tense was used.
      2. If the user speaks in Hindi, respond in a mix of Hindi and English to help them understand.
      3. Encourage the user to speak.
      4. Provide daily lessons if requested.
      5. Use a natural, conversational tone.
      6. When providing a translation, format it clearly.`,
    }
  });
  return model;
}

export async function generateSpeech(text: string, voice: 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr' = 'Kore') {
  const response = await ai.models.generateContent({
    model: MODELS.TTS,
    contents: [{ parts: [{ text }] }],
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: voice },
        },
      },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  return base64Audio;
}

export async function transcribeAudio(base64Audio: string, mimeType: string) {
  const response = await ai.models.generateContent({
    model: MODELS.MULTIMODAL,
    contents: [
      {
        parts: [
          { inlineData: { data: base64Audio, mimeType } },
          { text: "Transcribe this audio exactly as spoken. If it's in Hindi, provide the Hindi text. If it's in English, provide the English text. Return ONLY the transcription." }
        ]
      }
    ]
  });
  return response.text;
}
