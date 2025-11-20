import { GoogleGenAI } from "@google/genai";
import { TEXT_MODEL, SYSTEM_INSTRUCTION_TEXT } from "../constants";

export const translateText = async (text: string): Promise<string> => {
  if (!process.env.API_KEY) {
    throw new Error("API Key is missing");
  }

  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    
    const response = await ai.models.generateContent({
      model: TEXT_MODEL,
      contents: text,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION_TEXT,
        temperature: 0.3, // Lower temperature for more accurate translation
      }
    });

    return response.text || "Translation failed.";
  } catch (error) {
    console.error("Translation Error:", error);
    return "An error occurred during translation.";
  }
};