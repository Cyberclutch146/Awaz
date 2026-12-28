# Emergency services, state by state

Checked on 2026-12-28, from public pages only. Nobody was called or written to. The app reads the same table from `packages/shared/src/delivery/regions.ts`: change both together.

Calling 112 works everywhere. This table is about **SMS**, which matters most to someone who cannot speak clearly. Awaz offers a message to the emergency service only where the state's own service says it takes one (**confirmed**), only in a production release, and the person presses send.

| State | SMS to | Certainty | Source |
|---|---|---|---|
| West Bengal | 112 | Reported | The [national portal](https://112.gov.in/resources) says SMS to 112. The [state police](https://wbpolice.gov.in/wbp/common/WBP_Emergency_Dial.aspx) lists 112 and says nothing on SMS, and so does [Kolkata Police](https://kolkatapolice.gov.in/contact/) |
| Bihar | 112 | Confirmed | [State portal](https://br.erss.in/) |
| Uttar Pradesh | 7233000100 (WhatsApp 7570000100) | Confirmed | UP-112's leaflet, 2024 |
| Odisha | 112 | Reported | [Odisha Police](https://police.odisha.gov.in/en/sun/homepage/police-initiative) takes SMS but does not say on which number |
| Assam, Jharkhand, Sikkim | - | Unknown | Nothing found |

## To do before a release

- Ask West Bengal, in an ordinary enquiry and never through 112: does ERSS take SMS, on which number, in which languages, and does a person read it? The state police page gives `ersswb@policewb.gov.in` for complaints about the service.
- Check every row again. Numbers change, and the UP leaflet is from 2024.
- Uttar Pradesh's two numbers look like ordinary mobiles, so they are blocked by name in the app, the Android module and the server, like 112 itself.
