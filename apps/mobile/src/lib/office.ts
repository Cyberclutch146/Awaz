// The one delivery office of the app. It outlives every screen, and its packets outlive the app.
import { createApi, createOffice } from '@awaz/shared';
import { API_URL } from './config';
import { save } from './db';
import { newToken } from './ids';
import { onArrived, sendSms } from './sms';

export const office = createOffice({
  api: API_URL ? createApi(API_URL) : null,
  sms: sendSms,
  ref: newToken,
  save: (packets) => save('packets', packets),
});

onArrived((incident, to) => office.arrived(incident, to));
