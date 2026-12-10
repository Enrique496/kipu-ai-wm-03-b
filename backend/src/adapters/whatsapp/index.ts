import { CloudApiAdapter } from './CloudApiAdapter';
import { EvolutionAdapter } from './EvolutionAdapter';
import { WhatsAppProvider } from './WhatsAppProvider';

let currentDriver: 'CLOUD_API' | 'EVOLUTION' =
  process.env.WHATSAPP_DRIVER === 'CLOUD_API' ? 'CLOUD_API' : 'EVOLUTION';

export function getWhatsAppProvider(): WhatsAppProvider {
  if (currentDriver === 'CLOUD_API') {
    return new CloudApiAdapter();
  }
  return new EvolutionAdapter();
}

export function setWhatsAppDriver(driver: 'CLOUD_API' | 'EVOLUTION'): WhatsAppProvider {
  currentDriver = driver;
  return getWhatsAppProvider();
}