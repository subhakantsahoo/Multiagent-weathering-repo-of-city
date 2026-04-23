# AI Agent Node.js Weather App

A terminal-based Node.js weather assistant that uses a stronger single-agent loop plus a real weather API to answer natural-language weather questions.

## Features

- Ask weather questions in plain English from the terminal
- Uses a live weather API instead of hardcoded values
- Lets the model decide when to call the weather tool
- Adds retry-safe parsing and a capped reasoning loop
- Returns structured weather observations to the agent
- Handles bad tool calls and API failures more gracefully
- Built with Node.js, `openai`, `axios`, and `readline-sync`
- Stronger prompt-orchestrated single-agent loop for learning how AI agents work

## How It Works

The app follows a stronger single-agent workflow:

1. The user asks a weather-related question.
2. The model creates a plan.
3. The model emits an action such as calling `getWeatherDetails(city)`.
4. Node.js executes the real weather API request.
5. The tool result is sent back as a structured observation.
6. The model produces the final answer.
7. The loop stops safely if the model keeps returning invalid output.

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
W_API=https://api.weatherapi.com/v1/current.json
W_API_KEY=your_weatherapi_key
```

## Run the App

```bash
node index.js
```

Then ask something like:

```text
what is the weather of Delhi
```

## Example Flow

```text
>> what is the weather of Delhi
AI Agent: The current weather in Delhi is 3.8℃
```

## What This Project Demonstrates

- Real API integration inside an AI agent workflow
- Basic tool calling with an LLM
- Passing observations back into the model
- Guardrails for invalid model output
- Building a simple CLI-based AI application in Node.js

## Notes

- Keep your API keys in `.env`, not directly in source code.
- If your keys were previously committed, rotate them before publishing the repo.
- The current project is CLI-based and focused on learning agent orchestration.
- Type `exit` to close the terminal session.

## Future Improvements

- Return richer weather details like humidity, condition, and wind speed
- Add conversation memory controls so long chats stay lightweight
- Support multiple cities in one question
- Add forecast support instead of only current weather
- Move from manual JSON prompting to native function/tool calling

## License

ISC
