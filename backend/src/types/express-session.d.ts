import 'express-session';
import { SessionUser } from '../common/decorators/current-user.decorator';

declare module 'express-session' {
  interface SessionData {
    user?: SessionUser;
  }
}
