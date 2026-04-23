# AI Agent Node.js Weather App

A terminal-based Node.js project that shows both a stronger single-agent weather assistant and a simple multi-agent weather workflow using a real weather API.

## What This Repo Contains

- `index.js`: stronger single-agent version
- `multi-agent.js`: multi-agent version with 2 separate agents and 2 separate functions
- Real weather data fetched from WeatherAPI
- Prompt-driven tool calling with the OpenAI SDK through the Hugging Face router

## Agent Versions

### 1. Single-Agent Version

The file `index.js` contains one agent that:

1. Reads the user request
2. Plans the next step
3. Calls `getWeatherDetails(city)` when needed
4. Receives the observation
5. Produces the final answer

This version is useful for learning the basics of agent loops, tool calling, and observation handling.

### 2. Multi-Agent Version

The file `multi-agent.js` contains a simple 2-agent workflow:

1. `WeatherAgent` gathers live weather data
2. `AnalystAgent` analyzes the gathered data and writes the final answer

It uses 2 separate functions:

- `getWeatherDetails(city)`: fetches real weather data for a city
- `analyzeWeatherSet(weather_data)`: analyzes multiple weather results and computes summary information

This version is useful for learning agent handoff, role separation, and multi-step coordination.

## Multi-Agent Flow

The multi-agent file follows this pattern:

1. The user asks a weather question
2. `WeatherAgent` decides which cities need live weather data
3. `WeatherAgent` calls `getWeatherDetails(city)` one or more times
4. The collected weather data is handed off to `AnalystAgent`
5. `AnalystAgent` calls `analyzeWeatherSet(...)`
6. `AnalystAgent` returns the final user-facing answer

## Features

- Ask weather questions in plain English from the terminal
- Uses a live weather API instead of hardcoded values
- Shows both single-agent and multi-agent AI patterns
- Includes retry-safe JSON parsing and capped reasoning loops
- Handles tool errors and invalid output more safely
- Demonstrates tool calling, observation passing, and agent handoff
- Built with Node.js, `openai`, `axios`, and `readline-sync`

## Tech Stack

- Node.js
- OpenAI SDK
- Hugging Face router endpoint
- WeatherAPI
- Axios
- Readline Sync

## Project Structure

```text
.
├── index.js
├── multi-agent.js
├── package.json
├── package-lock.json
└── .env
```

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Create your environment variables

Add the following values to `.env`:

```env
HF_TOKEN=your_huggingface_router_token
HF_BASE_URL=your_huggingface_router_base_url
HF_MODEL=your_model_name
W_API=https://api.weatherapi.com/v1/current.json
W_API_KEY=your_weatherapi_key
```

## Run The Apps

### Single-Agent

```bash
node index.js
```

### Multi-Agent

```bash
node multi-agent.js
```

You can ask things like:

```text
what is the weather of Delhi
compare the weather of Delhi and Mumbai
which city is hotter, Delhi or Jaipur?
```

Type `exit` to close either CLI session.

## What This Project Demonstrates

- Real API integration inside an AI agent workflow
- Stronger single-agent orchestration
- Multi-agent handoff between specialized agents
- Tool calling with 2 separate functions
- Passing observations back into the model
- Structuring LLM output with JSON-based control loops

## Notes

- Keep your API keys in `.env`, not directly in source code.
- If your keys were previously committed, rotate them before publishing the repo.
- The project is CLI-based and focused on learning agent orchestration patterns.
- The current implementation is prompt-driven, not native function-calling.

## Future Improvements

- Move from prompt-based tool calling to native function/tool calling
- Add forecast support instead of only current weather
- Add conversation memory controls so long chats stay lightweight
- Add a coordinator agent above the current 2-agent workflow
- Store agent outputs in a more structured conversation state

## License

ISC
