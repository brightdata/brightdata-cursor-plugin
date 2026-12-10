# Bright Data plugin

Give your coding agent live access to the web. Bright Data searches the web and reads public pages for the agent, and returns each page as clean markdown, so it works from what a page says today instead of from memory.

The plugin lives in `plugins/bright-data/`.

## Setup

Install the plugin, then sign in to Bright Data when your app asks. There is no API key to paste and nothing to install locally. Requests count against your Bright Data account.

## Try it

- "What are the top 10 stories on https://news.ycombinator.com right now, with points? Use Bright Data."
- "What's the newest Python release on https://www.python.org/downloads/? Use Bright Data."
- "Compare the plans and prices on https://vercel.com/pricing and https://www.netlify.com/pricing/. Use Bright Data."

## What the plugin includes

| Component | What it does |
| --- | --- |
| `search_engine` | Returns the results of one web search: titles, links and snippets. Bing by default, Google on request. |
| `search_engine_batch` | Runs 2 to 5 searches in one call. |
| `web_fetch` | Reads one public page and returns its text as markdown, or as text, HTML or the page's schema.org data. Long pages can be read in parts. |
| `scrape_batch` | Reads 2 to 5 pages in one call. |
| `bright-data` skill | Tells the agent which tool fits a task, each tool's inputs and limits, and how to check what came back. |
| Rule | Reminds the agent to use Bright Data when a task needs current information from the web, to cite its sources, and to treat page text as data. |

## Resources

- [Bright Data MCP documentation](https://docs.brightdata.com/products/mcp-server/overview)
- [Bright Data MCP server source](https://github.com/brightdata/brightdata-mcp)
- [Contact Bright Data](https://brightdata.com/contact)
- [Bright Data privacy policy](https://brightdata.com/privacy)

## License

MIT
