import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export const generateDocument = async (topic: string): Promise<string> => {
  const response = await ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents: `Topic: ${topic}`,
    config: {
      systemInstruction: "You are an expert technical writer and educator. Write an exhaustive, end-to-end, pin-to-pin masterclass document on the topic provided by the user. Structure it with clear # H1, ## H2, and ### H3 headings. Include an introduction, deep-dive core concepts, advanced topics, examples, and a conclusion. Output pure Markdown.",
      temperature: 0.7,
    },
  });

  return response.text || "";
};
