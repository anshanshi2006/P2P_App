# PeerConnect — Decentralised Study & Chat Room

A browser-to-browser study chat built with **WebRTC DataChannels**. Users exchange chat messages directly between their devices. GitHub Pages only hosts the static HTML, CSS and JavaScript files; it does not receive or store chat messages.

> **Group details to complete before submission:** Replace the four member placeholders below with the correct names, SAP IDs and actual contributions. Every member must make commits using their own GitHub account.

## Group members

| Member | Name | SAP ID | Contribution |
|---|---|---|---|
| 1 | [Name] | [SAP ID] | [Actual contribution] |
| 2 | [Name] | [SAP ID] | [Actual contribution] |
| 3 | [Name] | [SAP ID] | [Actual contribution] |
| 4 | [Name] | [SAP ID] | [Actual contribution] |

## Live link

After enabling GitHub Pages, add the published URL here:

`https://<github-username>.github.io/P2P_App/submissions/<group-name>/`

## Features

- One-to-one browser connection using WebRTC `RTCPeerConnection` and an ordered `RTCDataChannel`.
- Manual offer/answer exchange: one peer creates an offer, the other creates an answer, and the first peer applies that answer. This avoids a signalling backend.
- Chat messages are exchanged through the data channel after the connection is established.
- Message history is stored in each user's own browser using `localStorage`.
- Peers request and exchange recent history when a data channel opens.
- Message IDs prevent the same message from appearing twice after history synchronisation.
- A Lamport-style logical clock is used for ordering messages without relying only on device wall clocks.
- Incoming message text is rendered with `textContent`, not interpreted as HTML.
- Incoming message length, history size and packet size are limited.
- The application supports one peer connection at a time, avoiding a full-mesh connection explosion.

## How to run

1. Open `index.html` in a modern browser for a local UI check. For WebRTC clipboard features and realistic deployment testing, use HTTPS or localhost.
2. Deploy the folder to GitHub Pages (steps below).
3. Open the live HTTPS URL on two different devices/browsers.
4. On Device A, enter a display name and click **Create connection offer**.
5. Copy Device A's offer code and transfer it privately to Device B (for example, by a temporary message).
6. On Device B, paste the offer into the connection-code box and click **Accept offer & create answer**.
7. Copy Device B's answer and send it back to Device A.
8. On Device A, paste the answer and click **Apply answer**.
9. Wait for the status to show **Connected**, then exchange messages.

The offer/answer codes contain WebRTC connection information. Share them only with the intended peer. The app does not provide identity authentication; display names can be impersonated.

## Decentralised-system problems addressed

| Assignment problem | How PeerConnect addresses it |
|---|---|
| 1. Late joiners see no history | When the data channel opens, the new peer sends a history request. The connected peer responds with its recent locally held messages. |
| 2. Data lost on refresh | Each browser saves its own message history in `localStorage`; refreshing the page reloads that local copy. |
| 3. Messages in the wrong order | Messages carry a logical clock. Peers update the clock on receipt and sort by logical clock, with message ID as a deterministic tie-breaker. This is a practical ordering strategy, not a guarantee of a universal real-world chronology. |
| 4. Duplicate messages | Every message has a UUID. The receiver ignores a message ID it has already stored, including repeats arriving during history sync. |
| 9. Malicious input | Incoming JSON is parsed and validated; text length and packet/history sizes are bounded; message content is displayed using `textContent` so HTML/script text is not executed. |
| 7. Too many people in one room | This version intentionally supports a one-to-one connection rather than connecting every participant to every other participant. This keeps connection count bounded, but does not provide group mesh chat. |

## Architecture

```text
Device A (browser)                           Device B (browser)
------------------                           ------------------
Create SDP offer  -- copy/paste out-of-band --> Accept offer
Apply SDP answer  <-- copy/paste out-of-band -- Create SDP answer
       |                                              |
       +========== WebRTC DataChannel ================+
                    chat / history

Each device stores its own message history in its own localStorage.
GitHub Pages serves static application files only.
STUN helps peers discover network paths; it does not store chat messages.
```

## Libraries and services

- WebRTC APIs built into modern browsers (`RTCPeerConnection`, `RTCDataChannel`).
- Google public STUN server: `stun:stun.l.google.com:19302`.
- GitHub Pages for static hosting.
- Google Fonts (DM Sans and Manrope) for typography. The app's core communication does not depend on a JavaScript framework or backend.

**Network limitation:** STUN alone cannot establish every connection. Some restrictive NATs/firewalls require a TURN relay. A TURN service may relay encrypted WebRTC traffic; if one is added, credit the provider here. No TURN credentials are included in this starter project.

## Testing checklist

- [ ] Open the published app on two separate devices.
- [ ] Complete offer/answer exchange and confirm both sides show Connected.
- [ ] Send messages in both directions.
- [ ] Refresh one device and confirm its own history remains.
- [ ] Reconnect and confirm history sync does not create duplicate messages.
- [ ] Send a message containing `<script>alert(1)</script>` and verify it appears as text only.
- [ ] Try a message longer than 2,000 characters and confirm it is not sent.
- [ ] Test on a second network if possible; document any network restriction.

## Development issues / actual testing log

The assignment asks for at least five problems actually faced during development, with the cause, attempted fix and final solution. **Do not submit invented testing claims.** Use this table as a recording template and replace each bracketed field with what your group genuinely observes while building/testing:

| Problem observed | Why it happened | What we tried | Final solution / evidence |
|---|---|---|---|
| [Record actual issue 1] | [Cause] | [Attempt] | [Fix and test result] |
| [Record actual issue 2] | [Cause] | [Attempt] | [Fix and test result] |
| [Record actual issue 3] | [Cause] | [Attempt] | [Fix and test result] |
| [Record actual issue 4] | [Cause] | [Attempt] | [Fix and test result] |
| [Record actual issue 5] | [Cause] | [Attempt] | [Fix and test result] |

## GitHub submission steps (from the assignment brief)

1. One group member forks `https://github.com/Yogeshrathia07/P2P_App`.
2. Add the other three members as collaborators on the fork.
3. Clone the fork and create the group's folder:

   ```bash
   git clone https://github.com/<username>/P2P_App.git
   cd P2P_App
   mkdir -p submissions/<group-name>
   ```

4. Copy the contents of this project folder into `submissions/<group-name>/`.
5. Each member should make meaningful commits from their own GitHub account. Example:

   ```bash
   git add submissions/<group-name>
   git commit -m "Add PeerConnect P2P study chat"
   git push
   ```

6. In the fork, open **Settings → Pages → Deploy from a branch → main → /(root) → Save**.
7. Confirm the live URL works between two devices.
8. Open a pull request to the original repository. Use title `<group-name>: PeerConnect` and include all member names, SAP IDs and the live URL in the description.

## Important limitations

- The application is one-to-one, not a multi-user group room.
- Manual signalling is required for each new connection.
- Display names are not authenticated; a peer can claim another person's name.
- A peer can only provide history it still has stored and chooses to share. Offline devices cannot be contacted to delete their copies.
- `localStorage` is per browser/origin and has finite capacity; the app caps its retained history at 300 messages.
- The logical clock provides a consistent merge order for received messages but cannot prove the exact real-world order of simultaneous sends on devices with unsynchronised clocks.
