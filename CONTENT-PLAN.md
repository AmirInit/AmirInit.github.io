# Portfolio content plan

The [portfolio](index.html) summarizes three research papers and three public projects. All three [Journal](blog/index.html) entries lead to GitHub. Start with topics where the existing links and results support a more useful explanation on this site.

## First priorities

| Page | Reader’s question | Material to add before publishing |
| --- | --- | --- |
| `/research/bertcaps/` | What did BERTCaps measure, and how do I cite it? | Explain the ten Digikala categories and evaluation split. Distinguish sentiment accuracy (97.12%) from category accuracy (85.09%). Include a worked example, limitations, verified authorship, arXiv and BibTeX. |
| `/projects/chatarchive/` | How can I redact a chat locally and export it? | Walk through a fictional conversation with before-and-after screenshots. Compare Markdown, JSON and verified ZIP exports. Explain what verification checks and link to releases. |
| `/blog/windscribe-tab-messages/` | Why did three updates open 3,000 message channels? | Document how to repeat the 1,000-tab Vivaldi test. Show counts before and after the proposed patch, explain the redundant messages and link to the pull request. Channel counts alone cannot establish a speedup. |
| [Existing Alvand interview](media/alvand/index.html) | Where can I read the Hamadan TV interview in Persian or English? | Add a reviewed bilingual transcript alongside the video, aligned with its four chapters. Keep both languages on the existing page. |

## Additional pages if original material is available

- `/research/incomplete-facial-data/` could explain which facial regions were compared using VGG-Face. Show how rotation and zoom affected the comparison and link to the Persian conference paper.
- `/research/gan-networks/` could help readers compare service quality prediction and data classification across 4G, 5G and 6G. Build a source-linked comparison table from the survey.
- `/projects/life-observatory/` could show how active contribution days become living cells. Illustrate successive generations from one sample calendar and link to the demo and method.

## Publishing decisions

Keep one page per paper for both research context and citation. Link the Windscribe article from the project card and Journal. Leave press mentions, reposts and short summaries on the homepage when a separate page would only repeat links or copy an abstract.

Use the full URL under `https://amirinit.github.io/` as each page’s canonical URL. Keep internal links relative, such as `../../#research`, so visitors on `amirparsarabiei.ir` stay on that host.
