import OpenAI from "openai";
import readlineSync from "readline-sync";
import dotenv from "dotenv";
import axios from "axios";

dotenv.config();

const {
    HF_TOKEN,
    HF_BASE_URL,
    HF_MODEL,
    W_API,
    W_API_KEY
} = process.env;

function requireEnv(name, value) {
    if (!value) {
        throw new Error(`Missing ${name}. Set it before running the script.`);
    }
}

requireEnv("HF_TOKEN", HF_TOKEN);
requireEnv("HF_BASE_URL", HF_BASE_URL);
requireEnv("HF_MODEL", HF_MODEL);
requireEnv("W_API", W_API);
requireEnv("W_API_KEY", W_API_KEY);

const client = new OpenAI({
    baseURL: HF_BASE_URL,
    apiKey: HF_TOKEN
});

async function getWeatherDetails(city) {
    const normalizedCity = String(city || "").trim();

    if (!normalizedCity) {
        throw new Error("City name is required.");
    }

    try {
        const res = await axios.get(W_API, {
            params: {
                key: W_API_KEY,
                q: normalizedCity,
                aqi: "yes"
            },
            timeout: 10000
        });

        const { location, current } = res.data;

        return {
            city: location.name,
            region: location.region,
            country: location.country,
            temperature_c: current.temp_c,
            condition: current.condition?.text,
            humidity: current.humidity,
            wind_kph: current.wind_kph,
            feelslike_c: current.feelslike_c
        };
    } catch (error) {
        const apiMessage = error.response?.data?.error?.message;
        throw new Error(apiMessage || `Unable to fetch weather for "${normalizedCity}".`);
    }
}

const tools = {
    getWeatherDetails
};

const SYSTEM_PROMPT = `
You are a single weather assistant agent that reasons in short steps and uses tools when needed.

You must respond using newline-delimited JSON objects only.
Allowed object types:
{"type":"plan","plan":"short reasoning step"}
{"type":"action","function":"getWeatherDetails","input":"city name"}
{"type":"output","output":"final user-facing answer"}

Rules:
- Always plan before an action.
- Use getWeatherDetails when the user asks for live weather information.
- After emitting an action, stop. Do not invent the observation.
- When you receive an observation, continue reasoning from it.
- You may call the tool multiple times if the user asks about multiple cities.
- Keep plans brief.
- The final answer must be in an "output" object.
- Never emit markdown, code fences, or explanatory text outside JSON.
`;

const MAX_AGENT_STEPS = 8;

function extractJsonObjects(text) {
    const matches = text.match(/\{[\s\S]*?\}/g) || [];
    return matches
        .map((chunk) => {
            try {
                return JSON.parse(chunk);
            } catch {
                return null;
            }
        })
        .filter(Boolean);
}

async function runToolCall(call) {
    const fn = tools[call.function];

    if (!fn) {
        return {
            type: "observation",
            status: "error",
            function: call.function,
            observation: `Unknown tool: ${call.function}`
        };
    }

    try {
        const result = await fn(call.input);
        return {
            type: "observation",
            status: "success",
            function: call.function,
            observation: result
        };
    } catch (error) {
        return {
            type: "observation",
            status: "error",
            function: call.function,
            observation: error.message
        };
    }
}

async function runAgentTurn(messages) {
    for (let step = 0; step < MAX_AGENT_STEPS; step += 1) {
        const chat = await client.chat.completions.create({
            model: HF_MODEL,
            messages
        });

        const result = chat.choices[0].message.content?.trim();

        if (!result) {
            messages.push({
                role: "user",
                content: JSON.stringify({
                    type: "observation",
                    status: "error",
                    observation: "Empty model response. Return valid JSON."
                })
            });
            continue;
        }

        messages.push({ role: "assistant", content: result });

        const calls = extractJsonObjects(result);

        if (calls.length === 0) {
            messages.push({
                role: "user",
                content: JSON.stringify({
                    type: "observation",
                    status: "error",
                    observation: "Your last reply was not valid JSON. Respond with newline-delimited JSON objects only."
                })
            });
            continue;
        }

        for (const call of calls) {
            if (call.type === "output" && typeof call.output === "string") {
                return call.output;
            }

            if (call.type === "action") {
                const observation = await runToolCall(call);
                messages.push({
                    role: "user",
                    content: JSON.stringify(observation)
                });
            }
        }
    }

    return "I could not complete the request reliably within the step limit. Please try again.";
}

const messages = [{ role: "system", content: SYSTEM_PROMPT }];

while (true) {
    const query = readlineSync.question(">> ").trim();

    if (!query) {
        console.log("Please enter a weather question.");
        continue;
    }

    if (query.toLowerCase() === "exit") {
        console.log("Session closed.");
        break;
    }

    messages.push({
        role: "user",
        content: JSON.stringify({
            type: "user",
            user: query
        })
    });

    try {
        const output = await runAgentTurn(messages);
        console.log(`\nAI Agent: ${output}\n`);
    } catch (error) {
        console.log(`\nAI Agent: ${error.message}\n`);
    }
}
