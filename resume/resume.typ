#set document(
  title: "Amir Parsa Rabiei | Curriculum Vitae",
  author: "Amir Parsa Rabiei",
  description: "AI research, security engineering, education and selected software projects.",
  date: none,
)
#set page(paper: "a4", margin: (x: 16mm, y: 16mm))

#let ink = rgb("#171930")
#let body-color = rgb("#32394b")
#let muted = rgb("#515972")
#let accent = rgb("#503caf")
#let rule = rgb("#cbcadd")
#set text(font: ("Liberation Sans", "DejaVu Sans"), size: 10.8pt, fill: body-color, lang: "en")
#set par(leading: 0.605em, spacing: 0pt)
#show link: set text(fill: accent)
#show strong: set text(fill: ink)
#show heading.where(level: 1): it => block(above: 23pt, below: 13.5pt, width: 100%, sticky: true)[
  #grid(columns: (auto, 1fr), column-gutter: 10pt, align: horizon,
    text(size: 10.2pt, weight: "bold", tracking: 0.85pt, fill: accent, upper(it.body)),
    line(length: 100%, stroke: 0.55pt + rule),
  )
]

#let entry(name, meta, body: none) = block(above: 14pt, below: 0pt, width: 100%, breakable: false)[
  #grid(columns: (1fr, auto), column-gutter: 6pt, align: (left + horizon, right + horizon),
    text(size: 11pt, fill: ink, name),
    text(size: 9.7pt, fill: muted, meta),
  )
  #if body != none {
    v(8pt)
    body
  }
]

#let rows(..items) = grid(
  columns: (102pt, 1fr, auto),
  column-gutter: 8pt, row-gutter: 11pt,
  align: (left + horizon, left + horizon, right + horizon),
  ..items.pos()
)
#let date(body) = text(size: 9.7pt, fill: muted, body)
#let telegram = "https://t.me/bootparsa"
#let archive = "https://github.com/AmirInit/ChatArchive-Extension"
#let windscribe = "https://github.com/Windscribe/browser-extension-mv3/pull/8"
#let life = "https://github.com/AmirInit/Amirinit"
#let lab = "https://amirinit.github.io/Amirinit/"
#let bert = "https://arxiv.org/abs/2412.05591"
#let bert-rg = "https://www.researchgate.net/publication/386140009_BERTCaps_BERT_Capsule_for_Persian_Multi-Domain_Sentiment_Analysis"
#let gan = "https://www.researchgate.net/publication/391561422_A_survey_of_generative_adversarial_network_on_next_generation_network"
#let paper = "https://isnac.ir/show-paper/50740"
#let isca = "https://www.iscanews.ir/news/1206733/"
#let pana = "https://www.pana.ir/%D8%A8%D8%AE%D8%B4-%D8%A7%D8%AE%D8%A8%D8%A7%D8%B1-2/623615-%DA%A9%D8%B3%D8%A8-%D8%B1%D8%AA%D8%A8%D9%87-%D9%87%D8%A7%DB%8C-%D8%A8%D8%B1%D8%AA%D8%B1-%D8%A7%D8%B3%D8%AA%D8%A7%D9%86%DB%8C-%D8%AA%D9%88%D8%B3%D8%B7"
#let ana = "https://ana.ir/fa/news/889549/"
#let alvand = "https://amirinit.github.io/media/alvand/"
#let researchgate = "https://www.researchgate.net/profile/Amirparsa-Rabiei"

// Identity and contact details stay in the text layer of the PDF.
#grid(columns: (1fr, auto), align: bottom,
  text(size: 31pt, weight: "bold", tracking: -0.85pt, fill: ink)[Amir Parsa Rabiei#text(fill: accent)[.]],
  text(size: 13pt, fill: muted)[AI Researcher & Security Engineer],
)
#v(13pt)
#block(width: 100%)[
  #set text(size: 10pt)
  #link("mailto:amirparsarabii@gmail.com")[amirparsarabii\@gmail.com] #h(1fr)
  #link("https://amirinit.github.io/")[amirinit.github.io] #h(1fr)
  #link("https://github.com/AmirInit")[GitHub] #h(1fr)
  #link(researchgate)[ResearchGate] #h(1fr)
  #link(telegram)[Telegram \@bootparsa]
]
#v(11pt)
#line(length: 100%, stroke: 0.8pt + accent)
#v(12pt)
Computer engineering student with experience in AI consulting and security operations. Research spans Persian natural language processing, computer vision and mobile network performance.

= Selected research
#entry([*BERTCaps: BERT Capsule for Persian Multi-Domain Sentiment Analysis*], [#link(bert)[arXiv] · #link(bert-rg)[ResearchGate]], body: [
  Co-authored a #link("https://amirinit.github.io/research/bertcaps/")[2024 study] of Persian Digikala reviews. On the test set, BERTCaps reached *95.76%* accuracy for binary sentiment and *85.09%* for classification across ten product categories.
])
#entry([*A Survey of Generative Adversarial Network on Next Generation Network*], link(gan)[ResearchGate], body: [
  Co-authored a survey of how generative adversarial networks classify data and predict service quality in 4G, 5G and 6G networks. Compared the metrics used to evaluate those predictions.
])
#entry([*Deep Face Identification Using Incomplete Facial Data*], link(paper)[Conference paper], body: [
  Tested VGG-Face on partial, rotated and zoomed images. Combining features from several facial regions yielded better recognition than using a single region.
  #v(6pt)
  #text(size: 9.7pt, fill: muted)[International Congress of Science and Engineering, Japan · Title translated from Persian]
])

= Professional experience
#rows(
  [*AI Track Judge*], [Quera Technology Olympics], date[2026 · 1405 SH],
  [*AI Consultant*], [Deep Nex], date[2023–2025 · 1402–1403 SH],
  [*SOC Engineer*], [Arka, Security Operations Center], date[2022–2023 · 1401 SH],
)
#v(9pt)
#text(size: 9pt, fill: muted)[Gregorian dates are approximate. SH denotes Solar Hijri years.]

= Awards & interviews
#entry([*First place, IRAN CTF* · National cybersecurity competition · Team IrRaptors], [#link(isca)[ISCA News] #h(7pt) 2023])
#entry([*Second place, Khwarizmi Youth Festival* · Provincial student competition], [#link(pana)[PANA] #h(7pt) 2017])
#entry([*Protecting personal information online* · Interview], [#link(ana)[ANA News Agency] #h(7pt) 11 Jan 2024])
#entry([*Generative AI and superintelligence* · Shab-haye Alvand interview], [#link(alvand)[Hamadan TV] #h(7pt) 28 Nov 2023])

= Education & skills
#entry([*B.Sc. in Computer Engineering* · Software Engineering concentration], [In progress], body: [
  Islamic Azad University, Hamadan, Iran · Continuous undergraduate program
])
#v(11pt)
#rows(
  [*Languages & tools*], [Python, Rust, Linux, containers], [],
  [*Areas of interest*], [Machine learning, security operations, quantitative finance], [],
)

= Selected software
#grid(columns: (102pt, 1fr), column-gutter: 8pt, row-gutter: 11pt,
  [*#link(windscribe)[Windscribe PR \#8]*],
  [Proposed a fix for redundant Redux broadcasts. In a #link("https://amirinit.github.io/blog/windscribe-tab-messages/")[1,000-tab Vivaldi test], it cut message channel openings from *3,000 to zero* across three updates.],
  [*#link(archive)[ChatArchive]*],
  [Built a browser extension that lets users #link("https://amirinit.github.io/projects/chatarchive/")[redact AI chats locally] and export them as Markdown, JSON or verified ZIP archives.],
  [*#link(life)[Life Observatory]*],
  [Mapped GitHub contributions to cells in #link(lab)[Conway’s Game of Life]. The JavaScript simulation tracks population changes and detects repeating patterns.],
)
