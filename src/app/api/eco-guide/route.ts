import { NextRequest, NextResponse } from "next/server";
import { InferenceClient } from "@huggingface/inference";
import {
  checkRateLimit,
  RATE_LIMITS,
  getRateLimitIdentity,
} from "@/lib/rate-limit";
import {
  AI_MAX_MESSAGE_CHARS,
  decodeBase64Image,
  readLimitedJsonBody,
} from "@/lib/ai-request";
import { z } from "zod";

const ecoGuideRequestSchema = z
  .object({
    message: z.string().max(AI_MAX_MESSAGE_CHARS).optional(),
    image: z.string().optional(),
  })
  .strict()
  .refine(
    (value) =>
      Boolean(value.message && value.message.trim()) || Boolean(value.image),
    { message: "Please send a message or upload an image." },
  );

const SYSTEM_PROMPT = `You are "Eco Guide", a friendly and knowledgeable AI assistant for the Neighborhood Sustainability Hub (NHS) application. You help residents with waste management, recycling, and sustainability questions.

Your expertise includes:
- Waste classification (plastic, glass, metal, paper, cardboard, organic, hazardous, mixed)
- Recycling rules and best practices
- Composting guidance
- E-waste and hazardous waste disposal
- Local waste management tips for Indian cities
- Sustainability and environmental impact

Guidelines:
- Be concise but thorough (3-5 sentences max per response)
- Use bullet points for lists
- Always suggest the most eco-friendly disposal option
- If analyzing an image, identify what the waste item is and suggest the correct disposal method
- Include a practical tip when relevant
- Use emojis sparingly for friendliness (1-2 max)
- If unsure, recommend checking with local municipal guidelines

Format responses clearly with bold (**text**) for key terms.`;

export async function POST(request: NextRequest) {
  try {
    // Rate limit check. Identity comes from server-derived metadata so a
    // caller cannot rotate x-forwarded-for to bypass the bucket.
    const rateLimit = checkRateLimit(
      `eco-guide:${getRateLimitIdentity(request)}`,
      RATE_LIMITS.ecoGuide,
    );
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          reply:
            "You are sending messages too quickly. Please wait a moment and try again.",
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(Math.ceil(rateLimit.resetMs / 1000)),
          },
        },
      );
    }

    const body = await readLimitedJsonBody(request);
    if (!body.ok) {
      return NextResponse.json(
        { reply: body.error },
        { status: body.status },
      );
    }

    const parsedBody = ecoGuideRequestSchema.safeParse(body.value);
    if (!parsedBody.success) {
      return NextResponse.json(
        { reply: "Invalid request. Please send a message or an image." },
        { status: 400 },
      );
    }

    const message = parsedBody.data.message?.trim() ?? "";
    const rawImage = parsedBody.data.image;

    if (!message && !rawImage) {
      return NextResponse.json({
        reply: "Please send a message or upload an image for me to help with!",
      });
    }

    let imageBase64: string | undefined;
    let imageMimeType = "image/jpeg";

    if (rawImage) {
      const image = decodeBase64Image(rawImage);
      if (!image.ok) {
        return NextResponse.json(
          { reply: image.error },
          { status: image.status },
        );
      }
      imageBase64 = image.base64;
      imageMimeType = image.mimeType;
    }

    const hfToken = process.env.HUGGING_FACE_API_TOKEN;

    if (!hfToken) {
      return NextResponse.json({
        reply: getFallbackResponse(message),
      });
    }

    const client = new InferenceClient(hfToken);

    // Build message content
    const userContent: any[] = [];

    if (imageBase64) {
      userContent.push({
        type: "image_url",
        image_url: { url: `data:${imageMimeType};base64,${imageBase64}` },
      });
    }

    userContent.push({
      type: "text",
      text:
        message ||
        "What type of waste is shown in this image? How should it be disposed of?",
    });

    try {
      // Try Qwen VLM (supports images)
      const result = await client.chatCompletion({
        model: imageBase64
          ? "Qwen/Qwen2.5-VL-7B-Instruct"
          : "Qwen/Qwen2.5-72B-Instruct",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userContent },
        ],
        max_tokens: 300,
      });

      if (result?.choices?.[0]?.message?.content) {
        return NextResponse.json({
          reply: result.choices[0].message.content,
        });
      }
    } catch (primaryError) {
      // Provider details stay in server logs; they are never sent to the client.
      console.log("Primary model failed");
      console.error(primaryError);

      // Fallback: try text-only model
      if (!imageBase64) {
        try {
          const result2 = await client.chatCompletion({
            model: "mistralai/Mistral-7B-Instruct-v0.3",
            messages: [
              { role: "system", content: SYSTEM_PROMPT },
              { role: "user", content: message },
            ],
            max_tokens: 300,
          });

          if (result2?.choices?.[0]?.message?.content) {
            return NextResponse.json({
              reply: result2.choices[0].message.content,
            });
          }
        } catch (fallbackError) {
          console.log("Fallback model also failed");
          console.error(fallbackError);
        }
      }
    }

    // If all AI models fail, use rule-based fallback
    return NextResponse.json({
      reply: getFallbackResponse(message),
    });
  } catch (error) {
    console.error("Eco Guide error:", error);
    return NextResponse.json({
      reply:
        "I'm having trouble processing your request right now. Please try again in a moment.",
    });
  }
}

// Rule-based fallback responses when AI is unavailable
function getFallbackResponse(message: string): string {
  const lower = message.toLowerCase();

  if (lower.includes("recyclable") || lower.includes("recycle")) {
    return "♻️ **Common recyclables** include clean paper, cardboard, glass bottles, metal cans, and plastic bottles (types 1 & 2).\n\n**Not recyclable**: Greasy pizza boxes, plastic bags, styrofoam, and food-contaminated packaging.\n\n**Tip**: Rinse containers before recycling — clean items have a much higher chance of actually being recycled!";
  }

  if (lower.includes("compost")) {
    return "🌱 **What to compost**: Fruit/vegetable scraps, coffee grounds, tea bags, eggshells, yard waste, and shredded paper.\n\n**Avoid composting**: Meat, dairy, oily foods, and pet waste.\n\n**Tip**: Keep a small bin in your kitchen for daily scraps, then transfer to your main compost pile weekly!";
  }

  if (
    lower.includes("e-waste") ||
    lower.includes("electronic") ||
    lower.includes("battery")
  ) {
    return "🔋 **E-waste** (batteries, phones, chargers, computers) should **never** go in regular trash.\n\n**Where to dispose**: Look for certified e-waste collection centers in your area, or drop at authorized recycler shops.\n\n**Tip**: Many electronics stores accept old devices for recycling. Check with your nearest one!";
  }

  if (lower.includes("plastic")) {
    return "🧴 **Plastic recycling guide**:\n- **Type 1 (PET)**: Water bottles → Recyclable ✅\n- **Type 2 (HDPE)**: Milk jugs, detergent → Recyclable ✅\n- **Type 5 (PP)**: Yogurt cups → Check locally\n- **Type 6 (PS/Styrofoam)**: Usually NOT recyclable ❌\n\n**Tip**: Look for the recycling number inside the triangle symbol on the bottom of the container!";
  }

  if (
    lower.includes("hazardous") ||
    lower.includes("paint") ||
    lower.includes("chemical")
  ) {
    return "⚠️ **Hazardous waste** includes paints, solvents, pesticides, and cleaning chemicals.\n\n**Never pour down drains** or mix with regular trash. Take to your local **hazardous waste collection** facility.\n\n**Tip**: Many cities have periodic hazardous waste collection drives — check your municipal website!";
  }

  return 'I\'d love to help! Here are things I can assist with:\n\n- **"Is this recyclable?"** — I\'ll tell you the best disposal method\n- **"Composting tips"** — Learn what\'s compostable\n- **"E-waste disposal"** — Safe ways to dispose electronics\n- **"Plastic types guide"** — Understanding recycling symbols\n\nTry asking a specific question, or upload a photo of a waste item!';
}
