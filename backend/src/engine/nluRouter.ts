import { NluResult, VerticalConfig } from '../types';
import { SwarmAnalyzeOptions, SwarmOrchestrator } from './agents/swarmOrchestrator';
import { BantAsyncResult } from './agents/agent3BantAsync';

export class NluRouter {
  private swarm = new SwarmOrchestrator();

  public async analyzeMessage(
    userText: string,
    config: VerticalConfig,
    options: SwarmAnalyzeOptions = {}
  ): Promise<NluResult> {
    return this.swarm.analyzeMessage(userText, config, options);
  }

  public triggerAsyncBant(params: {
    text: string;
    replyText: string;
    config: VerticalConfig;
    history: Array<{ sender: string; text: string }>;
    customerName: string;
    customerPhone: string;
    onComplete: (result: BantAsyncResult) => void;
  }): void {
    this.swarm.triggerAsyncBant(params);
  }
}