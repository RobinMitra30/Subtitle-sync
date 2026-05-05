import { GoogleGenAI } from "@google/genai";

const apiKey = process.env.GEMINI_API_KEY;

export interface Subtitle {
  id: number;
  start: string;
  end: string;
  text: string;
}

export async function generateSubtitles(file: File, language: string = "English"): Promise<string> {
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured. Please add it to your secrets.");
  }

  const ai = new GoogleGenAI({ apiKey });
  
  // Convert file to base64
  const base64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      resolve(result.split(',')[1]); // Remove data:mime/type;base64,
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [
      {
        parts: [
          {
            text: `Generate a perfect SRT subtitle file for this video in ${language}. 
            Output ONLY the raw SRT content. Do not include any other text or markdown blocks. 
            Ensure the timestamps are accurate and in the format 00:00:00,000 --> 00:00:00,000.`
          },
          {
            inlineData: {
              mimeType: file.type,
              data: base64
            }
          }
        ]
      }
    ],
    config: {
      temperature: 0.1,
    }
  });

  const srtContent = response.text || "";
  // Strip markdown code blocks if present
  return srtContent.replace(/```[a-z]*\n?/gi, "").replace(/```/g, "").trim();
}

export function parseSRT(srt: string): Subtitle[] {
  const subtitles: Subtitle[] = [];
  const blocks = srt.split(/\n\s*\n/);

  blocks.forEach((block) => {
    const lines = block.split('\n').filter(l => l.trim() !== '');
    if (lines.length >= 3) {
      const id = parseInt(lines[0]);
      const timeMatch = lines[1].match(/(\d{2}:\d{2}:\d{2},\d{3}) --> (\d{2}:\d{2}:\d{2},\d{3})/);
      if (timeMatch) {
        const text = lines.slice(2).join(' ');
        subtitles.push({
          id,
          start: timeMatch[1],
          end: timeMatch[2],
          text
        });
      }
    }
  });

  return subtitles;
}
