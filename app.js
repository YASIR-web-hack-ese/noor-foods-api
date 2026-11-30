const API_URL = "http://127.0.0.1:8000";

function stockLabel(product) {
  if (product.is_discontinued) {
    return "No longer sold";
  } else if (product.stock_quantity === 0) {
    return "Out of stock";
  } else if (product.stock_quantity < 50) {
    return `Only ${product.stock_quantity} left`;
  } else {
    return "In stock";
  }
}

function formatPrice(price) {
  return `Rs ${Number(price).toLocaleString("en-PK")}`;
}

function productImageUrl(product) {
  const imagePath = product.attributes?.image_url || "images/rice.jpng.webp";
  return new URL(imagePath.replace(/^\/+/, ""), document.baseURI).href;
}

function productCard(product) {
  const stockClass =
    product.stock_quantity < 50 ? "stock low" : "stock";
  const imageUrl = productImageUrl(product);

  return `
    <li class="product-card">
      <img class="product-image" src="${imageUrl}" alt="${product.name}"
        onerror="this.onerror=null; this.src='images/rice.jpng.webp';">
      <h3>${product.name}</h3>
      <p class="price">${formatPrice(product.unit_price)}</p>
      <p class="${stockClass}">${stockLabel(product)}</p>
    </li>
  `;
}

function showProducts(products) {
  document.querySelector("#product-list").innerHTML =
    products.map(productCard).join("");
}

async function getJson(path) {
  const response = await fetch(`${API_URL}${path}`);

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.detail || `The API answered ${response.status}`);
  }

  return response.json();
}

async function loadProducts() {
  try {
    const products = await getJson("/products?limit=100");
    showProducts(products);
    document.querySelector("#product-message").textContent =
      `${products.length} product${products.length === 1 ? "" : "s"} loaded.`;
  } catch (error) {
    console.error(error);
    document.querySelector("#product-message").textContent =
      "Failed to load products.";
    document.querySelector("#product-list").innerHTML =
      "<li class=\"message\">Please make sure the API is running.</li>";
  }
}

async function loadCategories() {
  try {
    const categories = await getJson("/categories");
    document.querySelector("#category-list").innerHTML = categories
      .map((category) => `<li>${category.name}</li>`)
      .join("");
    document.querySelector("#category-message").textContent =
      `${categories.length} categor${categories.length === 1 ? "y" : "ies"} loaded.`;
  } catch (error) {
    console.error(error);
    document.querySelector("#category-message").textContent =
      "Failed to load categories.";
  }
}

async function checkOrderStatus(event) {
  event.preventDefault();
  const orderId = document.querySelector("#order-id").value;
  const message = document.querySelector("#order-message");
  message.textContent = "Checking order status...";

  try {
    const order = await getJson(`/orders/${orderId}`);
    message.textContent = `Order #${order.order_id} status: ${order.status}.`;
  } catch (error) {
    console.error(error);
    message.textContent = error.message || "Failed to load order status.";
  }
}

document.querySelector("#order-status-form").addEventListener(
  "submit",
  checkOrderStatus,
);

loadProducts();
loadCategories();
