type SystemMessage = {
  id: string;
  subject: string | null;
  text: string | null;
  preview: string | null;
  type: string;
  status: string;
  link: string | null;
  entityType: string | null;
  entityId: string | null;
  recipientId: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export function mapMessageToNotification(message: SystemMessage) {
  return {
    id: message.id,
    title: message.subject ?? 'Notification',
    message: message.text ?? message.preview ?? '',
    type: message.type === 'ALERT' ? 'WARNING' : 'INFO',
    isRead: message.status === 'READ',
    link: message.link,
    entityType: message.entityType,
    entityId: message.entityId,
    userId: message.recipientId,
    createdAt: message.createdAt,
    updatedAt: message.updatedAt,
  };
}
