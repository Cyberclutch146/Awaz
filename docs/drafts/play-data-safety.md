# Google Play: data safety answers

> **DRAFT for the owner to check** against the form on the day, and against the build that is uploaded. Wrong answers can take the app down.

Google calls data "collected" when it leaves the phone, and "shared" when it goes on to somebody else ([Google's page](https://support.google.com/googleplay/android-developer/answer/10787469?hl=en)). What is only worked with on the phone is neither. That is why the voice is not in the table.

| Question | Answer | Why |
|---|---|---|
| Does the app collect or share required types of data? | Yes | The report |
| Is all of it encrypted on the way? | Yes, to our server | https only. **An SMS is not encrypted:** say so in the notice, and check how the form wants it put |
| Can people ask for it to be deleted? | Yes | In the app, "Delete everything". The form also wants a web address for this: [address] |
| Reviewed by an outside expert? | No | Not until it has been |

| Type of data | Collected | Shared | Needed or a choice | What for |
|---|---|---|---|---|
| Precise location | Yes | Yes | Needed | How the app works |
| Name | Yes | Yes | Needed | How the app works |
| Address | Yes | Yes | A choice | How the app works |
| Phone number (of the contacts) | Yes | Yes, with the phone company that calls them | Needed | How the app works |
| Other personal information (age, sex) | Yes | Yes | A choice | How the app works |
| Health information | Yes | Yes | A choice | How the app works |
| Other messages in the app (questions and answers) | Yes | Yes | A choice | How the app works |
| Contacts (the phone's own list) | No | No | - | Awaz never reads it. The person types each number |
| Voice or sound recordings | No | No | - | Stays on the phone, and only as a pattern |
| App activity, diagnostics, device ids, advertising | No | No | - | There is no such code in it |

"Shared" is the careful answer: the person sends it on purpose to people they chose, and Google may not count that. If you use that exception, read its exact words first. Not "processed for a moment only": the server keeps it for up to three days.
