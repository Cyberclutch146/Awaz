// The one delivery office of the app. It outlives every screen, and its packets outlive the app.
import { createApi, createOffice } from '@awaz/shared';
import { API_URL, REAL_112 } from './config';
import { save } from './db';
import { newToken } from './ids';
import { onArrived, sendSms } from './sms';

/** The code as it is now: a page that has to wait for internet is made with the newest. */
export const operator = { code: '' };

export const office = createOffice({
  api: API_URL ? createApi(API_URL) : null,
  sms: sendSms,
  ref: newToken,
  code: () => operator.code,
  test: !REAL_112,
  save: (packets) => save('packets', packets),
});

onArrived((incident, to) => office.arrived(incident, to));
