# Optional model review for news

[English](MODELS.md) · [Türkçe](MODELS.tr.md)

## 1. Export and review the input

In Content Studio settings, enable **News review with a model**. Open News and select **Export headlines** inside News review. The file contains up to 60 titles currently loaded in the browser and their FreshRSS entry IDs. It omits descriptions, article links and account settings. Titles from private feeds can still be private. Review the file before sharing it. Use a local model when the data must stay on your machine. Run the commands in a separate folder containing only the files you intend to process.

## 2. Choose a model

For **ChatGPT on desktop**, generate the prompt below, open it locally, and paste its contents into a plain chat. Do the same in **Claude Desktop**, either in a plain chat or in the Code tab using a folder that contains only the review prompt. Save only the JSON response as content-studio-review.json. These are prompted desktop workflows. Neither application is controlled by the FreshRSS extension.

~~~sh
python3 tools/news_review.py prompt content-studio-news.json \
  --rule "Hide only routine price moves and standard promotions." > news-prompt.txt
~~~

Use [Codex CLI](https://learn.chatgpt.com/docs/non-interactive-mode) or [Claude Code CLI](https://code.claude.com/docs/en/headless) from your terminal. The commands reuse your own CLI sign-in. Start in a disposable directory, use a read-only Codex sandbox, and restrict Claude’s tools for this text-only job:

~~~sh
codex exec --sandbox read-only --skip-git-repo-check -o content-studio-review.json - < news-prompt.txt

claude -p --tools "" --output-format text < news-prompt.txt > content-studio-review.json
~~~

Any other CLI that can consume a text prompt and return the specified JSON can be used in the same way. [ChatGPT desktop setup](https://learn.chatgpt.com/docs/app) · [Claude Code desktop setup](https://code.claude.com/docs/en/desktop)

For a **local open-weight model**, start [Ollama](https://docs.ollama.com/api/chat) locally and select an installed, local model from your Ollama list. Avoid cloud model identifiers when you want local inference. The helper connects to localhost on port 11434:

~~~sh
python3 tools/news_review.py run content-studio-news.json \
  --provider ollama --model YOUR_LOCAL_MODEL \
  --rule "Hide only routine promotions." > content-studio-review.json
~~~

For a **hosted API**, configure a model ID from your provider and set its key in your own terminal environment. The command below explicitly opts into sending the reviewed headlines. Substitute openai, anthropic or gemini, with the corresponding environment variable OPENAI_API_KEY, ANTHROPIC_API_KEY or GEMINI_API_KEY. Keep your key out of review files and FreshRSS settings. Hosted providers and CLI services process the text according to the settings and terms of your account.

~~~sh
python3 tools/news_review.py run content-studio-news.json \
  --provider gemini --model YOUR_MODEL_ID --allow-remote \
  --rule "Hide only routine promotions." > content-studio-review.json
~~~

[OpenAI Responses API](https://developers.openai.com/api/reference/resources/responses/methods/create) · [Anthropic Messages API](https://platform.claude.com/docs/en/api/messages/create) · [Gemini Generate Content](https://ai.google.dev/api/generate-content)

## 3. Validate and import

~~~sh
python3 tools/news_review.py validate content-studio-news.json \
  content-studio-review.json > checked-review.json
~~~

Open the result and check the hide decisions before importing. Then choose **Import review JSON** in the FreshRSS News review panel. A classification groups reports of the same event, adds topic tags or hides a card from the extension view. It does not delete articles. A priority phrase takes precedence over a hide decision. Clear classifications from the same panel to return to the built-in title rules. Model output can be wrong or inconsistent for short headlines.

The input and output files stay in the location where you saved them. Content Studio makes no model call, and the optional terminal helper sends a batch only when you invoke its run command.
