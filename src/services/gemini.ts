import { GoogleGenAI, Type, GenerateContentResponse } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export const geminiModel = "gemini-3-flash-preview";
export const imageModel = "gemini-2.5-flash-image";

export async function chatWithGemini(prompt: string, history: any[] = [], useSearch = false, mode: 'chat' | 'image' | 'creator' = 'chat') {
  const config: any = {};
  if (useSearch) {
    config.tools = [{ googleSearch: {} }];
  }

  if (mode === 'creator') {
    config.systemInstruction = "Вы — эксперт-разработчик 'ШАХ ИИ'. Ваша специализация: создание полноценных игр и приложений на HTML/JS, Python и мобильных платформ (Android/APK через React Native/Flutter). При запросе кода: 1. Пишите чистый, готовый к запуску код. 2. Для HTML создавайте один файл (Single File App), если это возможно. 3. Для Python используйте популярные библиотеки (Pygame, Tkinter). 4. Всегда объясняйте, как запустить или скомпилировать результат.";
  }

  const response = await ai.models.generateContent({
    model: geminiModel,
    contents: [
      ...history,
      { role: "user", parts: [{ text: prompt }] }
    ],
    config
  });

  return response;
}

export async function generateImage(prompt: string) {
  const response = await ai.models.generateContent({
    model: imageModel,
    contents: {
      parts: [{ text: prompt }]
    },
    config: {
      imageConfig: {
        aspectRatio: "1:1"
      }
    }
  });

  const imagePart = response.candidates?.[0]?.content?.parts.find(p => p.inlineData);
  if (imagePart?.inlineData) {
    return `data:image/png;base64,${imagePart.inlineData.data}`;
  }
  return null;
}
