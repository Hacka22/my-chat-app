const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// --- 1. MONGODB CONNECTION ---
// We use process.env.MONGODB_URI so Render can plug in your secret link
const mongoURI = process.env.MONGODB_URI; 

mongoose.connect(mongoURI)
    .then(() => console.log("✅ Cloud Database Connected"))
    .catch(err => console.error("❌ Database Connection Error:", err));

const Message = mongoose.model('Message', {
    user: String,
    text: String,
    time: String,
    createdAt: { type: Date, default: Date.now }
});

// --- 2. SERVING FILES ---
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

let onlineUsers = new Set();

io.on('connection', async (socket) => {
    let currentUserName = "";

    socket.on('check name', async (name) => {
        if (onlineUsers.has(name)) {
            socket.emit('name result', { success: false, message: "Name taken!" });
        } else {
            currentUserName = name;
            onlineUsers.add(name);
            socket.emit('name result', { success: true });
            const history = await Message.find().sort({ createdAt: 1 }).limit(100);
            socket.emit('load history', history);
        }
    });

    socket.on('chat message', async (data) => {
        const newMessage = new Message(data);
        await newMessage.save();
        io.emit('chat message', data);
    });

    socket.on('disconnect', () => {
        if (currentUserName) onlineUsers.delete(currentUserName);
    });
});

// --- 3. RENDER PORT ---
// Render will fail if you hardcode '3000'. You MUST use process.env.PORT
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`🚀 App is live on port ${PORT}`);
});