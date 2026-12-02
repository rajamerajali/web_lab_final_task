import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, collection, getDocs, addDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyD1XfqgS4OQTyaD9Fyt3_lobw4CAeHq3rY",
  authDomain: "mylabproject-bc978.firebaseapp.com",
  projectId: "mylabproject-bc978",
  storageBucket: "mylabproject-bc978.firebasestorage.app",
  messagingSenderId: "220868885275",
  appId: "1:220868885275:web:cddab5539752aee8ceb1be"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

let currentUser = null;
let cart = []; 

const msgDiv = document.getElementById('message');
const authSection = document.getElementById('authSection');
const shopSection = document.getElementById('shopSection');
const userEmailDisplay = document.getElementById('userEmailDisplay');
const productList = document.getElementById('productList');
const cartItemsDiv = document.getElementById('cartItems');
const cartTotalSpan = document.getElementById('cartTotal');

// --- AUTHENTICATION ---

document.getElementById('signupBtn').addEventListener('click', () => {
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    showMessage("Processing...", "black");
    createUserWithEmailAndPassword(auth, email, password)
        .then(() => showMessage("Account created!", "success"))
        .catch(err => showMessage(err.message, "error"));
});

document.getElementById('loginBtn').addEventListener('click', () => {
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    showMessage("Processing...", "black");
    signInWithEmailAndPassword(auth, email, password)
        .then(() => showMessage("Login successful!", "success"))
        .catch(err => showMessage(err.message, "error"));
});

document.getElementById('logoutBtn').addEventListener('click', () => {
    signOut(auth);
    cart = []; 
    renderCart();
});

onAuthStateChanged(auth, (user) => {
    if (user) {
        currentUser = user;
        authSection.style.display = 'none';
        shopSection.style.display = 'grid';
        document.getElementById('logoutBtn').style.display = 'inline-block';
        userEmailDisplay.innerText = user.email;
        loadProducts();
    } else {
        currentUser = null;
        authSection.style.display = 'flex';
        shopSection.style.display = 'none';
        document.getElementById('logoutBtn').style.display = 'none';
        userEmailDisplay.innerText = '';
        showMessage("", "black");
    }
});

function showMessage(msg, type) {
    msgDiv.innerText = msg;
    msgDiv.className = 'message ' + type;
}

// --- PRODUCTS (Advanced) ---

async function loadProducts() {
    productList.innerHTML = "<p>Loading products...</p>";
    try {
        const querySnapshot = await getDocs(collection(db, "products"));
        productList.innerHTML = ''; 
        
        if(querySnapshot.empty) {
            productList.innerHTML = "<p>No products found. Add some in Firebase.</p>";
            return;
        }

        querySnapshot.forEach((doc) => {
            const p = doc.data();
            
            // Random Image Logic: Agar DB mein image URL nahi hai, toh picsum se random le aayenge (seed lagakar consistent rakhenge)
            const imageUrl = p.image || `https://picsum.photos/seed/${doc.id}/400/300`;

            productList.innerHTML += `
                <div class="product-card">
                    <img src="${imageUrl}" alt="${p.name}" class="product-image">
                    <div class="product-info">
                        <div class="product-title">${p.name}</div>
                        <div class="product-price">Rs. ${p.price}</div>
                        <button class="btn btn-primary" onclick="addToCart('${doc.id}', '${p.name}', ${p.price}, '${imageUrl}')">Add to Cart</button>
                    </div>
                </div>
            `;
        });
    } catch (error) {
        productList.innerHTML = "<p style='color:red;'>Error loading products.</p>";
        console.error(error);
    }
}

// --- CART LOGIC (Advanced) ---

window.addToCart = function(id, name, price, image) {
    const existingItem = cart.find(item => item.id === id);
    if (existingItem) {
        existingItem.quantity += 1;
    } else {
        cart.push({ id, name, price, image, quantity: 1 });
    }
    renderCart();
};

window.updateQuantity = function(id, change) {
    const item = cart.find(item => item.id === id);
    if (item) {
        item.quantity += change;
        if (item.quantity <= 0) {
            cart = cart.filter(i => i.id !== id); // Remove if 0
        }
    }
    renderCart();
};

window.removeFromCart = function(id) {
    cart = cart.filter(item => item.id !== id);
    renderCart();
};

function renderCart() {
    cartItemsDiv.innerHTML = '';
    let total = 0;

    if (cart.length === 0) {
        cartItemsDiv.innerHTML = '<p class="empty-cart">Cart is empty. Add some products!</p>';
        cartTotalSpan.innerText = "0";
        return;
    }

    cart.forEach((item) => {
        const itemTotal = item.price * item.quantity;
        total += itemTotal;
        
        cartItemsDiv.innerHTML += `
            <div class="cart-item">
                <img src="${item.image}" alt="${item.name}">
                <div class="cart-item-details">
                    <div class="cart-item-title">${item.name}</div>
                    <div class="cart-item-price">Rs. ${item.price}</div>
                    <div class="quantity-controls">
                        <button class="qty-btn" onclick="updateQuantity('${item.id}', -1)">-</button>
                        <span class="qty-display">${item.quantity}</span>
                        <button class="qty-btn" onclick="updateQuantity('${item.id}', 1)">+</button>
                    </div>
                </div>
                <button class="remove-btn" onclick="removeFromCart('${item.id}')">✖</button>
            </div>
        `;
    });

    cartTotalSpan.innerText = total;
}

// --- CHECKOUT ---

document.getElementById('checkoutBtn').addEventListener('click', async () => {
    if (cart.length === 0) return alert("Your cart is empty!");
    if (!currentUser) return alert("You must be logged in.");

    const totalAmount = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    
    const orderData = {
        userId: currentUser.uid,
        userEmail: currentUser.email,
        items: cart,
        total: totalAmount,
        status: "pending",
        createdAt: serverTimestamp()
    };

    try {
        await addDoc(collection(db, "orders"), orderData);
        alert(`Order placed successfully! Total: Rs. ${totalAmount}`);
        cart = [];
        renderCart();
    } catch (error) {
        console.error("Error: ", error);
        alert("Failed to place order.");
    }
});