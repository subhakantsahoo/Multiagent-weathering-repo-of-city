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

function analyzeWeatherSet(payload) {
    const dataset = Array.isArray(payload) ? payload : payload?.weather_data;

    if (!Array.isArray(dataset) || dataset.length === 0) {
        throw new Error("Weather data is required for analysis.");
    }

    const validEntries = dataset.filter((item) => typeof item?.temperature_c === "number");

    if (validEntries.length === 0) {
        throw new Error("No valid temperature data found.");
    }

    const sortedByTemp = [...validEntries].sort((a, b) => a.temperature_c - b.temperature_c);
    const coolest = sortedByTemp[0];
    const warmest = sortedByTemp[sortedByTemp.length - 1];
    const averageTemperature =
        validEntries.reduce((sum, item) => sum + item.temperature_c, 0) / validEntries.length;

    return {
        city_count: validEntries.length,
        average_temperature_c: Number(averageTemperature.toFixed(1)),
        warmest_city: warmest.city,
        warmest_temperature_c: warmest.temperature_c,
        coolest_city: coolest.city,
        coolest_temperature_c: coolest.temperature_c,
        temperature_gap_c: Number((warmest.temperature_c - coolest.temperature_c).toFixed(1))
    };
}

function parseJsonLines(text) {
    return text
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line.startsWith("{") && line.endsWith("}"))
        .map((line) => {
            try {
                return JSON.parse(line);
            } catch {
                return null;
            }
        })
        .filter(Boolean);
}

async function runTool(toolMap, call) {
    const fn = toolMap[call.function];

    if (!fn) {
        return {
            type: "observation",
            status: "error",
            function: call.function,
            observation: `Unknown tool: ${call.function}`
        };
    }

    try {
        const observation = await fn(call.input);
        return {
            type: "observation",
            status: "success",
            function: call.function,
            observation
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

async function runAgent({ systemPrompt, toolMap, messages, maxSteps = 8 }) {
    for (let step = 0; step < maxSteps; step += 1) {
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
                    observation: "Empty response. Reply with valid JSON."
                })
            });
            continue;
        }

        messages.push({ role: "assistant", content: result });

        const records = parseJsonLines(result);

        if (records.length === 0) {
            messages.push({
                role: "user",
                content: JSON.stringify({
                    type: "observation",
                    status: "error",
                    observation: "Reply using newline-delimited JSON objects only."
                })
            });
            continue;
        }

        for (const record of records) {
            if (record.type === "output") {
                return record.output;
            }

            if (record.type === "action") {
                const observation = await runTool(toolMap, record);
                messages.push({
                    role: "user",
                    content: JSON.stringify(observation)
                });
            }
        }
    }

    throw new Error(`Agent exceeded step limit for prompt: ${systemPrompt.slice(0, 40)}...`);
}

const WEATHER_AGENT_PROMPT = `
You are WeatherAgent.
Your only job is to gather live weather for every city needed to answer the user.

You must reply using newline-delimited JSON only.
Allowed objects:
{"type":"plan","plan":"short step"}
{"type":"action","function":"getWeatherDetails","input":"city name"}
{"type":"output","output":{"user_goal":"original request","weather_data":[{"city":"...","temperature_c":0}]}}

Rules:
- Always plan before any action.
- Use getWeatherDetails for each needed city.
- You may call the tool multiple times.
- After you receive all observations, emit one output object with all collected weather_data.
- Do not answer the user directly.
- Do not use markdown.
`;

const ANALYST_AGENT_PROMPT = `
You are AnalystAgent.
Your job is to analyze the collected weather data and answer the user clearly.

You must reply using newline-delimited JSON only.
Allowed objects:
{"type":"plan","plan":"short step"}
{"type":"action","function":"analyzeWeatherSet","input":{"weather_data":[{"city":"...","temperature_c":0}]}}
{"type":"output","output":"final user-facing answer"}

Rules:
- Always plan before any action.
- Always call analyzeWeatherSet before the final answer.
- Use the tool result plus the raw weather data to write the final answer.
- Mention each city's current temperature.
- If there are multiple cities, mention the warmest, coolest, and average temperature.
- Do not use markdown.
`;

async function runMultiAgentTurn(userQuery) {
    const weatherMessages = [
        { role: "system", content: WEATHER_AGENT_PROMPT },
        {
            role: "user",
            content: JSON.stringify({
                type: "user",
                user: userQuery
            })
        }
    ];

    const weatherOutput = await runAgent({
        systemPrompt: WEATHER_AGENT_PROMPT,
        toolMap: { getWeatherDetails },
        messages: weatherMessages
    });

    const analystMessages = [
        { role: "system", content: ANALYST_AGENT_PROMPT },
        {
            role: "user",
            content: JSON.stringify({
                type: "handoff",
                from: "WeatherAgent",
                payload: weatherOutput
            })
        }
    ];

    return runAgent({
        systemPrompt: ANALYST_AGENT_PROMPT,
        toolMap: { analyzeWeatherSet },
        messages: analystMessages
    });
}

while (true) {
    const query = readlineSync.question("multi-agent >> ").trim();

    if (!query) {
        console.log("Please enter a weather question.");
        continue;
    }

    if (query.toLowerCase() === "exit") {
        console.log("Session closed.");
        break;
    }

    try {
        const output = await runMultiAgentTurn(query);
        console.log(`\nMulti Agent: ${output}\n`);
    } catch (error) {
        console.log(`\nMulti Agent: ${error.message}\n`);
    }
}
