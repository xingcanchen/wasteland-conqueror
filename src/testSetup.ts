import { afterEach } from "vitest";

// 很多测试是整段同步跑的模拟（一个文件连跑几分钟），中间不让出事件循环，工作进程就收不到主进程的回执，
// 向主进程汇报进度会超时（“Timeout calling onTaskUpdate”）。每个测试跑完让出一下。
afterEach(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));
