import { ConfigService } from '@nestjs/config';
import { MessageChannel } from '../../../../../modules/messaging/core/enums/message-channel.enum.js';
import { MessageType } from '../../../../../modules/messaging/core/enums/message-type.enum.js';
import { MessageStatus } from '../../../../../modules/messaging/core/enums/message-status.enum.js';
import {
  ProviderConfigurationError,
  ProviderRateLimitError,
  ProviderRejectedError,
} from '../../../../../modules/messaging/core/errors/delivery.errors.js';
import { RecipientType } from '../../../../../modules/messaging/core/enums/recipient-type.enum.js';
import type { MessagePayload } from '../../../../../modules/messaging/core/interfaces/message-payload.interface.js';
import { MetaWhatsAppProvider } from './meta-whatsapp.provider.js';

const configuration: Record<string, string> = {
  META_WHATSAPP_ACCESS_TOKEN: 'test-token',
  META_WHATSAPP_PHONE_NUMBER_ID: '123456789',
  META_WHATSAPP_GRAPH_API_VERSION: 'v23.0',
  META_WHATSAPP_TEMPLATE_MAP: JSON.stringify({
    'whatsapp.orders.order-confirmation': {
      name: 'approved_order_confirmation',
      language: 'en_US',
      bodyParameters: ['customerName', 'orderNumber', 'total', 'appName'],
    },
  }),
};

const createPayload = (): MessagePayload => ({
  channel: MessageChannel.WHATSAPP,
  type: MessageType.TRANSACTIONAL,
  templateKey: 'whatsapp.orders.order-confirmation',
  recipient: {
    type: RecipientType.CUSTOMER,
    phone: '+880 1712-345678',
  },
  templateVariables: {
    customerName: 'Test Customer',
    orderNumber: '1001',
    total: '৳1,200',
    appName: 'CommerceOS',
  },
});

const createProvider = (values = configuration) =>
  new MetaWhatsAppProvider({
    get: (key: string) => values[key],
  } as ConfigService);

describe('MetaWhatsAppProvider', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sends an approved template and normalizes the accepted response', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ messages: [{ id: 'wamid.test-1' }] }), {
        status: 200,
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const result = await createProvider().send(createPayload());

    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://graph.facebook.com/v23.0/123456789/messages');
    expect(options.headers).toMatchObject({
      Authorization: 'Bearer test-token',
    });
    expect(JSON.parse(options.body as string)).toMatchObject({
      messaging_product: 'whatsapp',
      to: '8801712345678',
      template: {
        name: 'approved_order_confirmation',
        language: { code: 'en_US' },
        components: [
          {
            type: 'body',
            parameters: [
              { type: 'text', text: 'Test Customer' },
              { type: 'text', text: '1001' },
              { type: 'text', text: '৳1,200' },
              { type: 'text', text: 'CommerceOS' },
            ],
          },
        ],
      },
    });
    expect(result).toMatchObject({
      status: MessageStatus.ACCEPTED,
      provider: 'META_WHATSAPP',
      providerMessageId: 'wamid.test-1',
    });
  });

  it('fails fast when credentials are missing', async () => {
    await expect(
      createProvider({}).send(createPayload()),
    ).rejects.toBeInstanceOf(ProviderConfigurationError);
  });

  it('does not send when no approved template mapping exists', async () => {
    await expect(
      createProvider({
        ...configuration,
        META_WHATSAPP_TEMPLATE_MAP: '{}',
      }).send(createPayload()),
    ).rejects.toBeInstanceOf(ProviderConfigurationError);
  });

  it('classifies Meta rate limits as retryable', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            error: {
              message: 'Rate limit reached',
              code: 4,
              is_transient: true,
            },
          }),
          { status: 429, headers: { 'retry-after': '2' } },
        ),
      ),
    );

    await expect(createProvider().send(createPayload())).rejects.toMatchObject({
      retryable: true,
      retryAfterMs: 2000,
    } satisfies Partial<ProviderRateLimitError>);
  });

  it('classifies permanent Meta validation errors as non-retryable', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            error: { message: 'Template is not approved', code: 132001 },
          }),
          { status: 400 },
        ),
      ),
    );

    await expect(createProvider().send(createPayload())).rejects.toMatchObject({
      retryable: false,
      code: 'META_WHATSAPP_132001',
    } satisfies Partial<ProviderRejectedError>);
  });

  it('rejects malformed recipient phone numbers before making a request', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const payload = createPayload();
    payload.recipient.phone = 'not-a-phone';

    await expect(createProvider().send(payload)).rejects.toMatchObject({
      code: 'INVALID_WHATSAPP_RECIPIENT',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
