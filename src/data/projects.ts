import type { Project } from '@/types/portfolio'

export const projects: Project[] = [
  {
    id: 'nextick', slug: 'nextick', title: 'NexTick', featured: true,
    category: 'Data Engineering',
    summary: 'A live Binance dashboard for trades, order book depth and candlesticks, with a built-in pipeline monitor.',
    description: 'NexTick is a read-only market dashboard. Switch symbols to update the order book, recent trades and chart together. Change candle intervals, add indicators such as RSI or trace a trade through the pipeline monitor.',
    technologies: ['Python', 'Kafka', 'QuestDB', 'NestJS', 'React', 'TypeScript', 'Socket.IO', 'Lightweight Charts', 'Docker'],
    githubUrl: 'https://github.com/iamzaneth/NexTick',
    detailsUrl: 'https://github.com/iamzaneth/NexTick#demos',
    highlights: ['Live trades and order book depth', 'Candle backfill and reconnect recovery', 'Worker health and Kafka traffic'],
    visualization: 'pipeline',
    visualTitle: 'From trades to candle history.',
    visualNote: 'Illustrated history path · live updates bypass QuestDB',
    story: [
      { label: 'The problem', text: 'Trades keep arriving while a chart loads history or reconnects. How can the chart catch up without showing the same candle twice?' },
      { label: 'The approach', text: 'Python backfills recent history while Kafka buffers trades. The browser subscribes to live updates before requesting history, then merges candles by timestamp.' },
      { label: 'The evidence', text: 'The recorded demos show symbol and interval changes. The pipeline monitor highlights each data route and shows worker activity alongside Kafka traffic.' },
    ],
    pipeline: [
      { id: 'binance', name: 'Binance', detail: 'trade source', icon: 'source', description: 'A Python producer reads trades and order book snapshots from a Binance WebSocket and publishes them to separate Kafka topics.', output: 'Trades and depth → Kafka', companion: 'Every pipeline starts with a little curiosity.' },
      { id: 'kafka', name: 'Kafka', detail: 'event stream', icon: 'stream', description: 'NestJS consumes trades and depth directly. A separate Python consumer groups trades by time interval and publishes candle updates back to Kafka.', output: 'Trades → Python candle processor', companion: 'Following the event trail. One tick at a time.' },
      { id: 'questdb', name: 'QuestDB', detail: 'candle storage', icon: 'storage', description: 'The processor stores only closed one-minute OHLCV candles in QuestDB. NestJS queries these rows to build longer intervals.', output: 'One-minute history → NestJS', companion: 'A place for every candle. Neat.' },
      { id: 'nestjs', name: 'NestJS', detail: 'delivery layer', icon: 'backend', description: 'NestJS serves candle history over REST and streams live market data via Socket.IO. GET /pipeline reports worker activity and Kafka traffic.', output: 'History and live data → React', companion: 'Connecting the dots, backend to frontend.' },
      { id: 'react', name: 'React', detail: 'chart interface', icon: 'chart', description: 'React combines history and live candles in Lightweight Charts. A separate pipeline view lets users inspect worker heartbeats and follow market events.', output: 'Market dashboard and pipeline monitor', companion: 'From raw events to something you can see.' },
    ],
  },
]
