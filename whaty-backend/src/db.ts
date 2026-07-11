import mongoose from 'mongoose';
import { config } from './config';

// Import all models so their indexes are registered before syncIndexes().
import './models/organization.model';
import './models/user.model';
import './models/contact.model';
import './models/conversation.model';
import './models/message.model';
import './models/waba-account.model';
import './models/webhook-event.model';
import './models/note.model';
import './models/phonebook.model';
import './models/template.model';
import './models/broadcast.model';
import './models/chatbot.model';
import './models/flow-session.model';

export async function connectDb() {
  mongoose.set('strictQuery', true);
  await mongoose.connect(config.MONGODB_URI);
  // Deterministic index creation (replaces Prisma migrations for constraints).
  await mongoose.syncIndexes();
  return mongoose.connection;
}
