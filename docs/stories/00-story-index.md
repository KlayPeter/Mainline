# Mainline MVP 故事索引

本文档定义 Mainline 的实现顺序。每个故事完成后必须通过相应验证并提交代码，才能进入下一故事。

| 顺序 | Story | 目标 | 依赖 | 状态 |
| --- | --- | --- | --- | --- |
| 01 | [工程基础](./01-foundation.md) | 建立可运行的本地三工作区和功能文档机制 | 无 | 已完成 |
| 02 | [本地数据基础](./02-local-data-foundation.md) | Fastify、TypeBox、SQLite、迁移和共享契约 | 01 | 已完成 |
| 03 | [Today 与任务](./03-today-and-tasks.md) | 今日任务、CRUD、普通任务完成 | 02 | 已完成 |
| 04 | [AI 提案与中断](./04-ai-proposals-and-interruptions.md) | DeepSeek 提案、用户确认、现实中断 | 03 | 已完成 |
| 05 | [结果与契约](./05-outcomes-rewards-and-commitments.md) | 结果报告、经验、奖励、惩罚和待处理 | 03 | 已完成 |
| 06 | [目标与复盘](./06-goals-reviews-and-memory.md) | 章节、目标、里程碑、复盘与长期记忆 | 03、04、05 | 已完成 |
| 07 | 本地交付质量 | 备份恢复、PWA、通知、积分兑换架与上线门禁 | 02-06 | 已完成（本地版就绪） |

## 不在本轮故事内

- 账号、云同步和多人协作；
- 关系与财富领域；
- 社交、排行榜、金币、装备和复杂角色系统；
- 原生 App 与线上部署。
