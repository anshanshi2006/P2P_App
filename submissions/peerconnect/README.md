# PeerConnect — Decentralised Study & Chat Room

A browser-to-browser study chat application built using **WebRTC DataChannels**. Users can exchange chat messages directly between their devices without depending on a central messaging server.

GitHub Pages hosts the static HTML, CSS and JavaScript files. Chat messages are exchanged directly between connected browsers.

## 1. Student Details

| Role | Name | SAP ID | Contribution |
|---|---|---|---|
| Individual Developer | Anshanshi Pandey | 590024617 | Application UI, WebRTC connection flow, peer messaging, local history, message validation, documentation and testing |

**GitHub Username:** anshanshi2006

**GitHub Repository:** https://github.com/anshanshi2006/P2P_App

**Project Folder:** `submissions/peerconnect/`

**Submission Type:** Individual submission (subject to faculty approval).

## 2. Live Application

After enabling GitHub Pages, the application will be available at:

https://anshanshi2006.github.io/P2P_App/submissions/peerconnect/

The live link should be tested after deployment.

## 3. Project Objectives

The main objectives of PeerConnect are:

- To understand decentralised communication.
- To establish direct browser-to-browser communication using WebRTC.
- To exchange messages without a central messaging server.
- To maintain message history locally.
- To prevent duplicate messages.
- To handle message ordering.
- To validate incoming data and prevent malicious input.
- To understand the limitations of peer-to-peer networking.

## 4. Features

1. **Peer-to-Peer Communication:** Establishes a direct connection between two browsers using WebRTC.
2. **WebRTC DataChannels:** Transfers chat messages directly between connected devices.
3. **Manual Signalling:** Uses offer and answer exchange to establish the connection without a dedicated signalling server.
4. **Local Message History:** Stores messages in the browser using localStorage.
5. **History Synchronisation:** Exchanges recent messages when a connection is established.
6. **Duplicate Message Prevention:** Uses unique message IDs to prevent repeated messages.
7. **Message Ordering:** Uses a logical clock to help maintain a consistent message order.
8. **Input Validation:** Validates incoming messages and limits message sizes.
9. **XSS Protection:** Displays message content as text instead of executing HTML.
10. **Responsive Interface:** Provides a chat interface suitable for different screen sizes.

## 5. Technologies Used

| Technology | Purpose |
|---|---|
| HTML5 | Application structure |
| CSS3 | Styling and responsive design |
| JavaScript | Application functionality |
| WebRTC | Direct peer communication |
| RTCDataChannel | Message transfer |
| localStorage | Local message persistence |
| STUN | Helps discover network connection paths |
| GitHub | Source code management |
| GitHub Pages | Static website hosting |

## 6. How the Application Works

PeerConnect uses WebRTC to establish a direct connection between two browsers.

### Connection Process

1. Device A generates a WebRTC connection offer.
2. Device A shares the offer with Device B.
3. Device B accepts the offer and generates an answer.
4. Device B sends the answer back to Device A.
5. Device A applies the answer.
6. Both devices establish a peer-to-peer connection.
7. Messages are exchanged using WebRTC DataChannels.

### Architecture

```text
          DEVICE A                         DEVICE B
       (Web Browser)                    (Web Browser)

      Create Offer
           |
           | ---- Offer Code ----------->
           |                            |
           |                       Accept Offer
           |                       Create Answer
           |                            |
           | <---- Answer Code ---------
           |
       Apply Answer
           |
           |
           +======= WebRTC DataChannel =======+
           |                                  |
           |        Direct Communication      |
           |                                  |
        Send Message  <-------------->  Receive Message
        Receive Message <-------------> Send Message

       Local Storage                  Local Storage
       Message History                Message History
```

GitHub Pages only serves the application files. It does not act as the messaging server.

## 7. Decentralised-System Problems Addressed

PeerConnect addresses the following problems:

### Problem 1: Late Joiners Cannot See Previous Messages

**Solution:** When a new peer connects, it requests recent message history from the connected peer. The peer can respond with messages stored locally.

### Problem 2: Data Loss After Refreshing

**Solution:** Messages are stored in localStorage. Therefore, refreshing the browser does not automatically remove the locally saved chat history.

### Problem 3: Messages Arriving in the Wrong Order

**Solution:** A logical clock is used to help order messages. Message IDs provide a deterministic tie-breaker when timestamps are equal.

### Problem 4: Duplicate Messages

**Solution:** Every message has a unique ID. Before storing a received message, the application checks whether that ID already exists.

### Problem 5: Malicious Input

**Solution:** Incoming messages are validated, message sizes are limited, and textContent is used to display message content safely instead of interpreting it as HTML.

### Problem 6: Too Many Connections

**Solution:** The current version supports one-to-one communication rather than connecting every user to every other user. This limits the number of simultaneous peer connections.

## 8. Project Folder Structure

```text
P2P_App/
│
├── README.md
├── app.js
├── index.html
├── style.css
│
└── submissions/
    │
    └── peerconnect/
        │
        ├── index.html
        ├── styles.css
        ├── app.js
        ├── README.md
        └── .gitkeep
```

## 9. Instructions to Run the Application

### Step 1: Open the Application

Open the deployed HTTPS application URL in a modern browser.

### Step 2: Connect Device A

- Enter a display name.
- Click **Create connection offer**.
- Copy the generated offer code.

### Step 3: Connect Device B

- Open the same application on another device.
- Paste Device A's offer code.
- Click **Accept offer & create answer**.
- Copy the generated answer code.

### Step 4: Complete the Connection

- Return to Device A.
- Paste Device B's answer code.
- Click **Apply answer**.
- Wait until the connection status displays Connected.

### Step 5: Exchange Messages

Once connected, both users can exchange messages directly through the application.

**Note:** The offer and answer codes contain connection information. Share them only with the intended peer.

## 10. Testing Checklist

The following tests should be performed before final submission.

| Test Case | Expected Result | Status |
|---|---|---|
| Open application | Application loads successfully | Pending |
| Connect two devices | WebRTC connection established | Pending |
| Send message | Message received by other peer | Pending |
| Send message in reverse direction | Two-way communication works | Pending |
| Refresh browser | Local chat history remains | Pending |
| Synchronise history | Previous messages are received without duplicates | Pending |
| Send duplicate message | Duplicate is ignored | Pending |
| Send HTML/script text | Content is displayed as text | Pending |
| Send oversized message | Message is rejected | Pending |

Update the status after actually performing each test.

## 11. Development Problems and Solutions

The assignment requires documenting at least five problems encountered during development.

The following table is provided to record actual observations during implementation and testing.

| Problem | Possible Cause | Attempted Solution | Final Result |
|---|---|---|---|
| WebRTC connection failure | Network or ICE connectivity issue | Check offer and answer exchange | To be documented after testing |
| Messages not appearing | DataChannel not open | Check connection state | To be documented after testing |
| Chat history disappearing | Local storage issue | Check localStorage operations | To be documented after testing |
| Duplicate messages | Repeated history synchronisation | Check unique message IDs | To be documented after testing |
| Incorrect message ordering | Concurrent message arrival | Check logical clock implementation | To be documented after testing |

**Important:** These are testing areas, not claims that these errors have already occurred. Actual causes, attempts and results must be recorded after testing.

## 12. GitHub Deployment

The project is stored in the following directory:

`submissions/peerconnect/`

GitHub Pages deployment steps:

1. Open the repository Settings.
2. Select Pages.
3. Under Build and deployment, select Deploy from a branch.
4. Select the `main` branch.
5. Select the root (`/`) folder.
6. Click Save.
7. Wait for GitHub Pages to publish the website.
8. Open the published project URL and test it.

Expected application URL:

https://anshanshi2006.github.io/P2P_App/submissions/peerconnect/

## 13. Individual Contribution

The project is being developed individually by:

**Anshanshi Pandey**

**SAP ID:** 590024617

The individual contribution includes:

- Designing the application interface.
- Implementing the WebRTC connection workflow.
- Implementing peer-to-peer messaging.
- Managing local message history.
- Implementing message validation.
- Working on duplicate prevention and message ordering.
- Preparing documentation.
- Testing the application.
- Preparing GitHub deployment.

All contributions should be reflected truthfully in the Git commit history.

## 14. Limitations

- The current application supports one-to-one communication.
- Manual offer and answer exchange is required.
- Display names are not authenticated.
- STUN alone cannot guarantee connectivity across every network.
- Some restrictive networks may require a TURN relay.
- Message history is stored separately in each browser.
- Offline devices cannot be contacted to update or delete their stored copies.
- Logical clocks help establish a consistent order but cannot guarantee the exact real-world order of simultaneous messages.

## 15. Conclusion

PeerConnect demonstrates the basic principles of decentralised communication using WebRTC.

It enables two browsers to establish a direct connection and exchange messages without relying on a central messaging server. It also demonstrates local data persistence, message validation, duplicate prevention and logical message ordering.

Through this project, the concepts of peer-to-peer networking, decentralised architecture and browser-based communication can be understood practically.

---

**Project:** PeerConnect — Decentralised Study & Chat Room

**Developed by:** Anshanshi Pandey

**SAP ID:** 590024617

**GitHub:** https://github.com/anshanshi2006/P2P_App
