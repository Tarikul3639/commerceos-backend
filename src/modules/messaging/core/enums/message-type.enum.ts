/** Business purpose of a message; independent from its delivery channel. */
export enum MessageType {
  TRANSACTIONAL = 'TRANSACTIONAL',
  AUTHENTICATION = 'AUTHENTICATION',
  NOTIFICATION = 'NOTIFICATION',
  ALERT = 'ALERT',
  MARKETING = 'MARKETING',
}
