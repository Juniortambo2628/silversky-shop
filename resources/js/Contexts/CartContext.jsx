import { createContext, useContext, useState, useEffect, useCallback } from 'react';

const CartContext = createContext(null);

const CART_KEY = 'silversky_cart';

function loadCart() {
    try {
        const raw = localStorage.getItem(CART_KEY);
        return raw ? JSON.parse(raw) : [];
    } catch {
        return [];
    }
}

export function CartProvider({ children }) {
    const [items, setItems] = useState(loadCart);

    useEffect(() => {
        localStorage.setItem(CART_KEY, JSON.stringify(items));
    }, [items]);

    // `color` is an optional { id, name } object (from a product's color options).
    const addItem = useCallback((product, quantity = 1, color = null) => {
        setItems(prev => {
            const colorId = color?.id ?? null;
            const key = `${product.id}_${colorId ?? 'default'}`;
            const existing = prev.find(i => i.key === key);
            if (existing) {
                return prev.map(i =>
                    i.key === key ? { ...i, quantity: i.quantity + quantity } : i
                );
            }
            return [...prev, {
                key,
                product_id: product.id,
                code: product.code,
                name: product.name,
                price: product.is_poa ? 0 : Number(product.price) || 0,
                price_display: product.price_display,
                is_poa: product.is_poa,
                unit: product.unit,
                image: product.image || null,
                category_id: product.category_id,
                color_id: colorId,
                color_name: color?.name ?? null,
                color: color?.name ?? null, // display alias used by the Cart page
                quantity,
            }];
        });
    }, []);

    const removeItem = useCallback((key) => {
        setItems(prev => prev.filter(i => i.key !== key));
    }, []);

    const updateQuantity = useCallback((key, quantity) => {
        if (quantity < 1) return;
        setItems(prev =>
            prev.map(i => i.key === key ? { ...i, quantity } : i)
        );
    }, []);

    const clearCart = useCallback(() => setItems([]), []);

    const totalItems = items.reduce((sum, i) => sum + i.quantity, 0);
    const subtotal = items.reduce((sum, i) => sum + (i.price * i.quantity), 0);

    return (
        <CartContext.Provider value={{
            items, addItem, removeItem, updateQuantity, clearCart,
            totalItems, subtotal,
        }}>
            {children}
        </CartContext.Provider>
    );
}

export function useCart() {
    const ctx = useContext(CartContext);
    if (!ctx) throw new Error('useCart must be used within CartProvider');
    return ctx;
}
