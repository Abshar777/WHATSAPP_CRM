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
import './models/routing-config.model';
import './models/automation.model';
import './models/api-key.model';
import './models/integration.model';
import './models/product.model';
import './models/order.model';
import './models/whatsapp-flow.model';
import './models/flow-submission.model';
import './models/doctor.model';
import './models/appointment.model';
import './models/deletion-request.model';

export async function connectDb() {
  mongoose.set('strictQuery', true);
  await mongoose.connect(config.MONGODB_URI);
  // Deterministic index creation (replaces Prisma migrations for constraints).
  await mongoose.syncIndexes();
  return mongoose.connection;
}
