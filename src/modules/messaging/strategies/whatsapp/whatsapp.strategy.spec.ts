import { MessageChannel } from '../../core/enums/message-channel.enum.js';
import { MessageType } from '../../core/enums/message-type.enum.js';
import { RecipientType } from '../../core/enums/recipient-type.enum.js';
import { MessageStatus } from '../../core/enums/message-status.enum.js';
import type { MessagePayload } from '../../core/interfaces/message-payload.interface.js';
import { WhatsAppStrategy } from './whatsapp.strategy.js';

describe('WhatsAppStrategy', () => {
  const renderedPayload: MessagePayload = {
    channel: MessageChannel.WHATSAPP,
    type: MessageType.TRANSACTIONAL,
    templateKey: 'whatsapp.orders.order-confirmation',
    recipient: { type: RecipientType.CUSTOMER, phone: '+8801712345678' },
    text: 'Rendered body',
  };

  it('renders the registered template before delegating to Meta', async () => {
    const provider = {
      send: vi.fn().mockResolvedValue({
        status: MessageStatus.ACCEPTED,
        provider: 'META_WHATSAPP',
        providerMessageId: 'wamid.test',
      }),
    };
    const resolver = {
      execute: vi.fn().mockResolvedValue(renderedPayload),
    };
    const strategy = new WhatsAppStrategy(provider as never, resolver as never);
    const payload = { ...renderedPayload, text: undefined };

    await expect(strategy.send(payload)).resolves.toMatchObject({
      status: MessageStatus.ACCEPTED,
      providerMessageId: 'wamid.test',
    });
    expect(resolver.execute).toHaveBeenCalledWith(payload);
    expect(provider.send).toHaveBeenCalledWith(renderedPayload);
  });

  it('rejects direct WhatsApp messages without a template', async () => {
    const provider = { send: vi.fn() };
    const resolver = { execute: vi.fn() };
    const strategy = new WhatsAppStrategy(provider as never, resolver as never);

    await expect(
      strategy.send({ ...renderedPayload, templateKey: undefined }),
    ).rejects.toThrow(
      'WhatsApp messages must use a registered WhatsApp template.',
    );
    expect(resolver.execute).not.toHaveBeenCalled();
    expect(provider.send).not.toHaveBeenCalled();
  });
});
