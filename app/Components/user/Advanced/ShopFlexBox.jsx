'use client'

import { useNode, useEditor } from "@craftjs/core";
import { Button, ColorPicker, Divider, Input, Modal, Select, Slider, Switch } from "antd";
import { useEffect, useRef, useState, useMemo } from "react";
import { useCart } from '@/contexts/CartContext';
import { createPortal } from "react-dom";
import SnapPositionHandle from "../../editor/SnapPositionHandle";
import { useCraftSnap } from "../../utils/craft/useCraftSnap";
import { snapGridSystem } from "../../utils/grid/SnapGridSystem";
import ResizeHandles from "../support/ResizeHandles";
import { collection, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { useAuth } from '@/contexts/AuthContext';
import { db as DATABASE } from '@/lib/firebase';
import ContextMenu from "../../utils/context/ContextMenu";
import { useContextMenu } from "../../utils/hooks/useContextMenu";
import useEditorDisplay from "../../utils/craft/useEditorDisplay";
import PortalControls from "../support/PortalControls";
import { onShelf, shelf } from "@/lib/shopShelf";



// Custom Image component that doesn't allow src editing
export const ShopImage = ({
    src,
    alt = "",
    width = "100%",
    height = "100%",
    objectFit = "cover",
    borderRadius = 0,
    ...props
}) => {
    const { connectors: { connect, drag }, selected } = useNode((state) => ({
        selected: state.events.selected,
    }));

    return (
        <div
            ref={(ref) => ref && connect(drag(ref))}
            className={selected ? "selected-shop-image" : ""}
            style={{
                position: 'relative',
                outline: selected ? '2px solid #1890ff' : 'none',
                outlineOffset: '2px'
            }}
        >
            <img
                src={src}
                alt={alt}
                style={{
                    width,
                    height,
                    objectFit,
                    borderRadius,
                    display: 'block',
                    ...props.style
                }}
                {...props}
            />
        </div>
    );
};

ShopImage.craft = {
    props: {
        width: "100%",
        height: "100%",
        objectFit: "cover",
        borderRadius: 0,
    },
    rules: {
        canDrag: () => true,
        canDrop: () => false,
        canMoveIn: () => false,
        canMoveOut: () => false,
    },
    related: {
        styleMenu: {
            supportedProps: [
                'width', 'height', 'objectFit', 'borderRadius'
            ]
        }
    }
};

// Custom Text component that doesn't allow content editing
export const ShopText = ({
    text = "",
    fontSize = "16px",
    fontWeight = "normal",
    color = "#333",
    textAlign = "left",
    lineHeight = "1.4",
    ...props
}) => {
    const { connectors: { connect, drag }, selected } = useNode((state) => ({
        selected: state.events.selected,
    }));

    return (
        <div
            ref={(ref) => ref && connect(drag(ref))}
            className={selected ? "selected-shop-text" : ""}
            style={{
                outline: selected ? '2px solid #1890ff' : 'none',
                outlineOffset: '2px'
            }}
        >
            <span
                style={{
                    fontSize,
                    fontWeight,
                    color,
                    textAlign,
                    lineHeight,
                    ...props.style
                }}
                {...props}
            >
                {text}
            </span>
        </div>
    );
};

ShopText.craft = {
    props: {
        text: "",
        fontSize: "16px",
        fontWeight: "normal",
        color: "#333",
        textAlign: "left",
        lineHeight: "1.4",
    },
    rules: {
        canDrag: () => true,
        canDrop: () => false,
        canMoveIn: () => false,
        canMoveOut: () => false,
    },
    related: {
        styleMenu: {
            supportedProps: [
                'fontSize', 'fontWeight', 'color', 'textAlign', 'lineHeight'
            ]
        }
    }
};


// Replace the entire ShopFlexBox component with this fixed version:

export const ShopFlexBox = ({
    // Shop-specific props
    selectedProducts = [],
    selectedCategories = [],
    selectedCollections = [],
    showAllWhenNoSelection = true,
    disableMockFallback = false,
    baseUrl = "shop.com/shop",
    linkType = "name",
    showDiscount = true,
    showQuickAdd = true,
    showWishlist = true,
    autoSlide = false,
    slideInterval = 3000,

    // Layout props
    width = "100%",
    height = "auto",
    minWidth = "auto",
    maxWidth = "",
    minHeight = "auto",
    maxHeight = "",
    display = "flex",
    flexDirection = "row",
    flexWrap = "wrap",
    justifyContent = "flex-start",
    alignItems = "stretch",
    gap = 20,
    padding = 20,
    backgroundColor = "transparent",
    borderRadius = 8,

    // Container Positioning (match Box API)
    position = "relative",
    top = 0,
    left = 0,

    // Product Item Styling Props
    itemWidth = "280px",
    itemBackgroundColor = "white",
    itemBorderRadius = "8px",
    itemBoxShadow = "0 2px 8px rgba(0,0,0,0.1)",
    itemPadding = "16px",
    itemGap = "8px",
    itemBorder = "none",

    // Image Styling Props
    imageHeight = "200px",
    imageBorderRadius = "8px",
    imageObjectFit = "cover",
    imageMarginBottom = "12px",

    // Title Styling Props
    titleFontSize = "16px",
    titleFontWeight = "600",
    titleFontFamily = "Arial, sans-serif",
    titleColor = "#333",
    titleLineHeight = "1.4",
    titleMarginBottom = "8px",

    // Price Styling Props
    priceFontSize = "18px",
    priceFontFamily = "Arial, sans-serif",
    priceColor = "#ff4d4f",
    priceFontWeight = "bold",
    originalPriceFontSize = "14px",
    originalPriceFontFamily = "Arial, sans-serif",
    originalPriceColor = "#999",
    priceGap = "8px",

    // Button Styling Props
    buttonBackgroundColor = "#000",
    buttonColor = "white",
    buttonFontFamily = "Arial, sans-serif",
    buttonBorderRadius = "6px",
    buttonPadding = "12px 16px",
    buttonFontSize = "14px",
    buttonFontWeight = "500",
    buttonBorder = "none",
    buttonMarginTop = "8px",

    // Badge Styling Props
    badgeBackgroundColor = "#ff4d4f",
    badgeColor = "white",
    badgeFontSize = "12px",
    badgeFontFamily = "Arial, sans-serif",
    badgePadding = "4px 8px",
    badgeBorderRadius = "4px",

    // Wishlist Button Styling Props
    wishlistBackgroundColor = "rgba(255,255,255,0.9)",
    wishlistSize = "32px",
    wishlistColor = "#333",

    className = "",
    children
}) => {
    const { connectors: { connect, drag }, actions: { setProp }, selected: isSelected, id: nodeId } = useNode((node) => ({
        selected: node.events.selected,
        id: node.id,
    }));

    // Context menu functionality
    const { contextMenu, handleContextMenu, closeContextMenu } = useContextMenu();
    const { hideEditorUI } = useEditorDisplay();
    // Rename Craft.js 'query' to avoid shadowing Firestore 'query' function
    const { actions: editorActions, query: craftQuery } = useEditor();

    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [currentImageIndex, setCurrentImageIndex] = useState({});
    const [isVariantModalOpen, setIsVariantModalOpen] = useState(false);
    const [currentProduct, setCurrentProduct] = useState(null);
    const [selectedElement, setSelectedElement] = useState('container');
    const [isAdjusting, setIsAdjusting] = useState(false);
    const cardRef = useRef(null);
    const dragRef = useRef(null);
    // Removed custom isDragging flag for MOVE handle; Craft manages drag lifecycle
    const [boxPosition, setBoxPosition] = useState({ top: 0, left: 0, width: 0, height: 0 });
    // Local resize state removed; centralized resize logic now lives in <ResizeHandles>

    // Firestore product sourcing
    const [fsProducts, setFsProducts] = useState([]);
    const [loadingProducts, setLoadingProducts] = useState(true);
    const [productsError, setProductsError] = useState(null);

    // On a published site the products are its owner's; in the editor, your own.
    const { sellerUserId } = useCart();
    const { user } = useAuth();
    const ownerId = sellerUserId || user?.uid;
    useEffect(() => {
        if (!ownerId) {
            setFsProducts([]);
            setLoadingProducts(false);
            return;
        }
        setLoadingProducts(true);
        return onSnapshot(
            query(collection(DATABASE, 'products'), where('userId', '==', ownerId), orderBy('created', 'desc')),
            (snap) => {
                setFsProducts(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
                setLoadingProducts(false);
                setProductsError(null);
            },
            (err) => {
                console.error('[ShopFlexBox] Could not load products:', err);
                setProductsError(err.message || 'Failed to load products');
                setLoadingProducts(false);
            }
        );
    }, [ownerId]);

    const mappedFsProducts = useMemo(() => fsProducts.map(onShelf).filter(Boolean), [fsProducts]);

    const availableProducts = useMemo(
        () => shelf(mappedFsProducts, { editing: !hideEditorUI, hideSamples: disableMockFallback || loadingProducts }),
        [mappedFsProducts, hideEditorUI, disableMockFallback, loadingProducts]
    );

    const availableCategories = useMemo(() => {
        const counts = new Map();
        availableProducts.forEach(p => {
            const cat = p.category || 'uncategorized';
            counts.set(cat, (counts.get(cat) || 0) + 1);
        });
        return Array.from(counts.entries()).map(([id, count]) => ({ id, name: id, count }));
    }, [availableProducts]);

    const availableCollections = useMemo(() => {
        const counts = new Map();
        availableProducts.forEach(p => {
            const cols = p.collections || (p.collection ? [p.collection] : []);
            cols.forEach(c => { if (c) counts.set(c, (counts.get(c) || 0) + 1); });
        });
        return Array.from(counts.entries()).map(([id, count]) => ({ id, name: id, count }));
    }, [availableProducts]);

    // Local editing state to prevent re-renders during adjustments
    const [editingState, setEditingState] = useState({
        activeSlider: null,
        tempValues: {}
    });

    const formatPrice = (price) => {
        return `$${(price / 100).toFixed(2)}`;
    };

    // Helper function to get products to display 
    const getDisplayProducts = () => {
        const source = availableProducts;
        if (!source.length) return [];
        if (selectedProducts.length === 0 && selectedCategories.length === 0 && selectedCollections.length === 0) {
            if (showAllWhenNoSelection) return source; // new behavior: auto show all
            return [];
        }
        let results = [];
        if (selectedProducts.length > 0) {
            results.push(...source.filter(p => selectedProducts.includes(p.id)));
        }
        if (selectedCategories.length > 0) {
            results.push(...source.filter(p => selectedCategories.includes(p.category)));
        }
        if (selectedCollections.length > 0) {
            results.push(...source.filter(p => {
                const cols = p.collections || (p.collection ? [p.collection] : []);
                return cols.some(c => selectedCollections.includes(c));
            }));
        }
        // Deduplicate
        const map = new Map();
        results.forEach(p => { if (!map.has(p.id)) map.set(p.id, p); });
        return Array.from(map.values());
    };

    // Helper functions
    const handleImageNav = (productId, direction) => {
    const product = availableProducts.find(p => p.id === productId);
        if (!product) return;

        const currentIndex = currentImageIndex[productId] || 0;
        let newIndex;

        if (direction === 'next') {
            newIndex = (currentIndex + 1) % product.images.length;
        } else {
            newIndex = currentIndex === 0 ? product.images.length - 1 : currentIndex - 1;
        }

        setCurrentImageIndex(prev => ({ ...prev, [productId]: newIndex }));
    };

    // Cart context (graceful fallback if provider missing)
    let addItem = () => {};
    try { ({ addItem } = useCart()); } catch {/* outside provider */}

    const add = (product, variant) => addItem({
        id: product.id,
        name: variant ? `${product.name} - ${variant.name}` : product.name,
        price: (variant || product).price,
        images: variant?.image ? [variant.image] : product.images,
    }, { variantId: variant?.id, meta: { category: product.category } });

    const handleQuickAdd = (product) => {
        if (product.sample || product.soldOut) return;
        if (product.variants.length > 1) {
            setCurrentProduct(product);
            setIsVariantModalOpen(true);
            return;
        }
        add(product, product.variants[0]);
    };

    const handleVariantSelect = (variant) => {
        add(currentProduct, variant);
        setIsVariantModalOpen(false);
        setCurrentProduct(null);
    };

    // Auto-slide effect
    useEffect(() => {
        if (!autoSlide) return;

        const interval = setInterval(() => {
            const displayProducts = getDisplayProducts();
            displayProducts.forEach(product => {
                if (product.images.length > 1) {
                    handleImageNav(product.id, 'next');
                }
            });
        }, slideInterval);

        return () => clearInterval(interval);
    }, [autoSlide, slideInterval, currentImageIndex]);

    // Snap + drag connectors (match Box implementation pattern)
    const { connectors: { connect: snapConnect, drag: snapDrag } } = useCraftSnap(nodeId);

    // Debug helper: expose a quick test to inspect connector attributes
    useEffect(() => {
        if (typeof window === 'undefined') return;
        window.testShopFlexBoxConnectors = () => {
            try {
                const nodeEl = cardRef.current;
                const handleEl = dragRef.current;
                console.log('[ShopFlexBox] connector diagnostics', {
                    nodeId,
                    nodeHasDom: !!nodeEl,
                    nodeDataAttr: nodeEl?.getAttribute('data-craft-node-id'),
                    handleDataAttr: handleEl?.getAttribute('data-craft-node-id'),
                    handleClasses: handleEl ? Array.from(handleEl.classList) : [],
                });
            } catch (e) {
                console.warn('[ShopFlexBox] connector diagnostics failed', e);
            }
        };
    }, [nodeId]);

    useEffect(() => {
        const connectElements = () => {
            if (cardRef.current) {
                try { snapConnect(cardRef.current); } catch(e) { try { connect(cardRef.current); } catch {} }
            }
            if (dragRef.current) {
                try { drag(dragRef.current); } catch {}
            }
        };
        connectElements();
        const t = setTimeout(connectElements, 120);
        return () => clearTimeout(t);
    }, [snapConnect, connect, drag, isSelected, nodeId]);

    // Update portal controls position
    const updateBoxPosition = () => {
        if (cardRef.current) {
            const rect = cardRef.current.getBoundingClientRect();
            setBoxPosition({
                top: rect.top + window.scrollY,
                left: rect.left + window.scrollX,
                width: rect.width,
                height: rect.height
            });
        }
    };

    // Keep portal + resize handles synced after Craft MOVE (container switch) or any style/size change
    useEffect(() => {
        if (!cardRef.current) return;
        const el = cardRef.current;

        // 1. Observe size changes
        const resizeObs = new ResizeObserver(() => updateBoxPosition());
        try { resizeObs.observe(el); } catch {}

        // 2. Observe attribute / style changes (position, transform, etc.)
        const mutationObs = new MutationObserver(muts => {
            for (const m of muts) {
                if (m.type === 'attributes') {
                    updateBoxPosition();
                    break;
                }
            }
        });
        try { mutationObs.observe(el, { attributes: true, attributeFilter: ['style', 'class'] }); } catch {}

        // 3. Handle MOVE drag lifecycle (Craft internal drag) by listening on dragRef
        let isPointerDragging = false;
        const handleMouseDown = () => { isPointerDragging = true; };
        const handleMouseUp = () => {
            if (!isPointerDragging) return;
            isPointerDragging = false;
            // Schedule a few delayed updates to catch final layout after Craft re-parenting
            updateBoxPosition();
            setTimeout(updateBoxPosition, 30);
            setTimeout(updateBoxPosition, 120);
        };
        const dragHandle = dragRef.current;
        if (dragHandle) {
            dragHandle.addEventListener('mousedown', handleMouseDown, { capture: true });
        }
        window.addEventListener('mouseup', handleMouseUp, true);

        // Initial sync (in case of late mount)
        updateBoxPosition();

        return () => {
            try { resizeObs.disconnect(); } catch {}
            try { mutationObs.disconnect(); } catch {}
            if (dragHandle) {
                dragHandle.removeEventListener('mousedown', handleMouseDown, { capture: true });
            }
            window.removeEventListener('mouseup', handleMouseUp, true);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cardRef.current, dragRef.current, nodeId]);
    useEffect(() => {
        if (!isSelected) return;
        updateBoxPosition();

        const onScroll = () => updateBoxPosition();
        const onResize = () => updateBoxPosition();

        // Find scrollable ancestor elements and listen to their scroll events so the portal
        // position updates when scrolling inside nested containers (not just window).
        const scrollParents = [];
        try {
            let el = cardRef.current?.parentElement;
            while (el && el !== document.body) {
                const style = window.getComputedStyle(el);
                const overflowY = style.overflowY || '';
                const isScrollable = /(auto|scroll)/.test(overflowY) || el.scrollHeight > el.clientHeight;
                if (isScrollable) scrollParents.push(el);
                el = el.parentElement;
            }
        } catch (e) {
            // ignore
        }

        // Attach listeners
        scrollParents.forEach(sp => sp.addEventListener('scroll', onScroll, { passive: true }));
        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', onResize);

        return () => {
            scrollParents.forEach(sp => sp.removeEventListener('scroll', onScroll));
            window.removeEventListener('scroll', onScroll);
            window.removeEventListener('resize', onResize);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isSelected]);

    // Local resize handler removed; centralized <ResizeHandles> internal logic will manage snapping & constraints

    // Create product item
    const createProductItem = (product) => {
        const currentImg = currentImageIndex[product.id] || 0;
            const hasDiscount = product.originalPrice && product.originalPrice > product.price; // Check if there is a discount
        const discountPercent = hasDiscount ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100) : 0;

        return (
            <div
                key={product.id}
                style={{
                    display: 'flex',
                    flexDirection: 'column',
                    width: itemWidth,
                    padding: itemPadding,
                    backgroundColor: itemBackgroundColor,
                    borderRadius: itemBorderRadius,
                    boxShadow: itemBoxShadow,
                    border: itemBorder,
                    position: 'relative',
                    marginBottom: '16px',
                    gap: itemGap
                }}
            >
                {/* Image Container */}
                <div
                    style={{
                        width: '100%',
                        height: imageHeight,
                        position: 'relative',
                        borderRadius: imageBorderRadius,
                        overflow: 'hidden',
                        marginBottom: imageMarginBottom
                    }}
                >
                    {/* Discount Badge */}
                    {(!!showDiscount && !!hasDiscount && discountPercent > 0) && (
                        <div
                            style={{
                                position: 'absolute',
                                top: 8,
                                left: 8,
                                background: badgeBackgroundColor,
                                color: badgeColor,
                                padding: badgePadding,
                                borderRadius: badgeBorderRadius,
                                fontSize: badgeFontSize,
                                fontFamily: badgeFontFamily,
                                fontWeight: 'bold',
                                zIndex: 10
                            }}
                        >
                            {discountPercent > 0 ? `${discountPercent}% OFF` : null}
                        </div>
                    )}

                    {/* Wishlist Button */}
                    {(!!showWishlist) && (
                        <button
                            style={{
                                position: 'absolute',
                                top: 8,
                                right: 8,
                                width: wishlistSize,
                                height: wishlistSize,
                                borderRadius: '50%',
                                background: wishlistBackgroundColor,
                                border: 'none',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                zIndex: 10,
                                cursor: 'pointer',
                                color: wishlistColor
                            }}
                            onClick={(e) => {
                                e.preventDefault();
                                console.log('Add to wishlist:', product.id);
                            }}
                        >
                            ♡
                        </button>
                    )}

                    {/* Product Image */}
                    <img
                        src={product.images[currentImg]}
                        alt={product.name}
                        style={{
                            width: '100%',
                            height: '100%',
                            objectFit: imageObjectFit
                        }}
                    />

                    {/* Image Navigation */}
                    {product.images.length > 1 && (
                        <>
                            <button
                                style={{
                                    position: 'absolute',
                                    left: 8,
                                    top: '50%',
                                    transform: 'translateY(-50%)',
                                    width: 28,
                                    height: 28,
                                    borderRadius: '50%',
                                    background: 'rgba(0,0,0,0.5)',
                                    color: 'white',
                                    border: 'none',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    cursor: 'pointer',
                                    zIndex: 10,
                                    fontSize: '12px'
                                }}
                                onClick={(e) => {
                                    e.preventDefault();
                                    handleImageNav(product.id, 'prev');
                                }}
                            >
                                ‹
                            </button>

                            <button
                                style={{
                                    position: 'absolute',
                                    right: 8,
                                    top: '50%',
                                    transform: 'translateY(-50%)',
                                    width: 28,
                                    height: 28,
                                    borderRadius: '50%',
                                    background: 'rgba(0,0,0,0.5)',
                                    color: 'white',
                                    border: 'none',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    cursor: 'pointer',
                                    zIndex: 10,
                                    fontSize: '12px'
                                }}
                                onClick={(e) => {
                                    e.preventDefault();
                                    handleImageNav(product.id, 'next');
                                }}
                            >
                                ›
                            </button>

                            {/* Image Dots */}
                            <div
                                style={{
                                    position: 'absolute',
                                    bottom: 8,
                                    left: '50%',
                                    transform: 'translateX(-50%)',
                                    display: 'flex',
                                    gap: '4px',
                                    zIndex: 10
                                }}
                            >
                                {product.images.map((_, index) => (
                                    <div
                                        key={index}
                                        style={{
                                            width: 6,
                                            height: 6,
                                            borderRadius: '50%',
                                            background: index === currentImg ? 'white' : 'rgba(255,255,255,0.5)',
                                            cursor: 'pointer'
                                        }}
                                        onClick={(e) => {
                                            e.preventDefault();
                                            setCurrentImageIndex(prev => ({ ...prev, [product.id]: index }));
                                        }}
                                    />
                                ))}
                            </div>
                        </>
                    )}
                </div>

                {/* Product Info */}
                <div style={{ display: 'flex', flexDirection: 'column', width: '100%' }}>
                    {/* Product Name */}
                    <span
                        style={{
                            fontSize: titleFontSize,
                            fontFamily: titleFontFamily,
                            fontWeight: titleFontWeight,
                            color: titleColor,
                            lineHeight: titleLineHeight,
                            marginBottom: titleMarginBottom
                        }}
                    >
                        {product.name}
                    </span>

                    {/* Price Container */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: priceGap }}>
                        <span
                            style={{
                                fontSize: priceFontSize,
                                fontFamily: priceFontFamily,
                                fontWeight: priceFontWeight,
                                color: priceColor
                            }}
                        >
                            {formatPrice(product.price)}
                        </span>
                        {(!!hasDiscount) && (
                            <span
                                style={{
                                    fontSize: originalPriceFontSize,
                                    fontFamily: originalPriceFontFamily,
                                    color: originalPriceColor,
                                    textDecoration: 'line-through'
                                }}
                            >
                                {formatPrice(product.originalPrice)}
                            </span>
                        )}
                    </div>

                    {/* Quick Add Button */}
                    {(!!showQuickAdd) && (
                        <button
                            style={{
                                backgroundColor: buttonBackgroundColor,
                                color: buttonColor,
                                fontFamily: buttonFontFamily,
                                borderRadius: buttonBorderRadius,
                                padding: buttonPadding,
                                fontSize: buttonFontSize,
                                fontWeight: buttonFontWeight,
                                width: '100%',
                                border: buttonBorder,
                                cursor: product.soldOut ? 'not-allowed' : 'pointer',
                                opacity: product.soldOut ? 0.5 : 1,
                                marginTop: buttonMarginTop
                            }}
                            disabled={product.soldOut}
                            onClick={(e) => {
                                e.preventDefault();
                                handleQuickAdd(product);
                            }}
                        >
                            {product.soldOut ? 'Sold out' : product.variants.length > 1 ? 'Choose an option' : 'Add to cart'}
                        </button>
                    )}
                </div>
            </div>
        );
    };

    const displayProducts = getDisplayProducts();

    return (
        <>
            <div
                ref={cardRef}
                data-craft-node-id={nodeId}
                className={`${isSelected ? 'ring-2 ring-blue-500' : ''} ${className} shop-flexbox`}
                style={{
                    width,
                    height,
                    display,
                    flexDirection,
                    flexWrap,
                    justifyContent,
                    alignItems,
                    gap,
                    padding,
                    backgroundColor,
                    borderRadius,
                    position,
                    top,
                    left,
                    minHeight: displayProducts.length === 0 ? '200px' : 'auto'
                }}
                onContextMenu={hideEditorUI ? undefined : handleContextMenu}
            >
                {/* Portal Controls (MOVE/POS) */}
                {isSelected && !hideEditorUI && (
                    <>
                        <PortalControls
                            boxPosition={boxPosition}
                            isSelected={isSelected}
                            setProp={setProp}
                            nodeId={nodeId}
                            dragRef={dragRef}
                            updateBoxPosition={updateBoxPosition}

                            onEditClick={() => setIsEditModalOpen(true)}
                            targetRef={cardRef}
                            editorActions={editorActions}
                            craftQuery={craftQuery}
                            minWidth={typeof minWidth === 'number' ? minWidth : parseInt(minWidth) || 50}
                            minHeight={typeof minHeight === 'number' ? minHeight : parseInt(minHeight) || 20}
                            onResize={updateBoxPosition}
                            onResizeEnd={updateBoxPosition}
                        />
            
                    </>
                )}
                {/* Edit button now lives inside portal controls */}

                {/* Products Display */}
                {displayProducts.length > 0 ? (
                    displayProducts.map(product => createProductItem(product))
                ) : (
                    <div
                        style={{
                            width: '100%',
                            height: '200px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexDirection: 'column',
                            gap: 8,
                            color: '#999',
                            backgroundColor: '#f9f9f9',
                            borderRadius: 8,
                            border: '2px dashed #ddd'
                        }}
                    >
                        <div style={{ fontSize: '48px' }}>🛍️</div>
                        <div style={{ fontSize: '16px', color: '#999', textAlign:'center' }}>
                            {loadingProducts && 'Loading products...'}
                            {!loadingProducts && productsError && 'Error loading products'}
                            {!loadingProducts && !productsError && !showAllWhenNoSelection && 'No products selected'}
                            {!loadingProducts && !productsError && showAllWhenNoSelection && 'No products available'}
                        </div>
                        {!hideEditorUI && (
                            <div style={{ fontSize: '14px', color: '#767676', textAlign:'center' }}>
                                Click edit to configure your shop
                            </div>
                        )}
                    </div>
                )}

                {children}
            </div>

            {/* Edit Modal */}
            <Modal
                title="Configure Shop Items & Styling"
                open={isEditModalOpen}
                onCancel={() => setIsEditModalOpen(false)}
                width={1400}
                style={{ top: 20, zIndex: 999999 }}
                footer={[
                    <Button key="cancel" onClick={() => setIsEditModalOpen(false)}>
                        Cancel
                    </Button>,
                    <Button key="save" type="primary" onClick={() => setIsEditModalOpen(false)}>
                        Save Changes
                    </Button>
                ]}
            >
                <StyleEditorModal 
                    selectedElement={selectedElement}
                    setSelectedElement={setSelectedElement}
                    setProp={setProp}
                    editingState={editingState}
                    setEditingState={setEditingState}
                    setIsAdjusting={setIsAdjusting}
                    isAdjusting={isAdjusting}
                    createProductItem={createProductItem}
                    formatPrice={formatPrice}
                    availableProducts={availableProducts}
                    availableCategories={availableCategories}
                    availableCollections={availableCollections}
                    showAllWhenNoSelection={showAllWhenNoSelection}
                    disableMockFallback={disableMockFallback}
                    // debugProducts removed
                    // Pass all style props
                    position={position}
                    top={top}
                    left={left}
                    itemWidth={itemWidth}
                    itemPadding={itemPadding}
                    itemGap={itemGap}
                    itemBackgroundColor={itemBackgroundColor}
                    itemBorderRadius={itemBorderRadius}
                    itemBoxShadow={itemBoxShadow}
                    imageHeight={imageHeight}
                    imageBorderRadius={imageBorderRadius}
                    imageMarginBottom={imageMarginBottom}
                    imageObjectFit={imageObjectFit}
                    titleFontSize={titleFontSize}
                    titleFontFamily={titleFontFamily}
                    titleLineHeight={titleLineHeight}
                    titleColor={titleColor}
                    titleMarginBottom={titleMarginBottom}
                    titleFontWeight={titleFontWeight}
                    priceFontSize={priceFontSize}
                    priceFontFamily={priceFontFamily}
                    priceColor={priceColor}
                    priceGap={priceGap}
                    originalPriceFontSize={originalPriceFontSize}
                    originalPriceFontFamily={originalPriceFontFamily}
                    originalPriceColor={originalPriceColor}
                    priceFontWeight={priceFontWeight}
                    buttonBackgroundColor={buttonBackgroundColor}
                    buttonBorderRadius={buttonBorderRadius}
                    buttonFontSize={buttonFontSize}
                    buttonFontFamily={buttonFontFamily}
                    buttonColor={buttonColor}
                    buttonMarginTop={buttonMarginTop}
                    buttonPadding={buttonPadding}
                    buttonFontWeight={buttonFontWeight}
                    badgeBackgroundColor={badgeBackgroundColor}
                    badgeFontSize={badgeFontSize}
                    badgeFontFamily={badgeFontFamily}
                    badgeColor={badgeColor}
                    badgeBorderRadius={badgeBorderRadius}
                    badgePadding={badgePadding}
                    wishlistBackgroundColor={wishlistBackgroundColor}
                    wishlistSize={wishlistSize}
                    wishlistColor={wishlistColor}
                    selectedProducts={selectedProducts}
                    selectedCategories={selectedCategories}
                    selectedCollections={selectedCollections}
                />
            </Modal>

            <Modal
                title={currentProduct?.name}
                open={isVariantModalOpen}
                onCancel={() => setIsVariantModalOpen(false)}
                footer={null}
                width={400}
            >
                <div style={{ display: 'grid', gap: 8 }}>
                    {currentProduct?.variants.map(variant => (
                        <Button
                            key={variant.id}
                            size="large"
                            disabled={variant.soldOut}
                            onClick={() => handleVariantSelect(variant)}
                            style={{ height: 'auto', minHeight: 44, display: 'flex', justifyContent: 'space-between', whiteSpace: 'normal', textAlign: 'left' }}
                        >
                            <span>{variant.name}</span>
                            <span>{variant.soldOut ? 'Sold out' : formatPrice(variant.price)}</span>
                        </Button>
                    ))}
                </div>
            </Modal>

            {/* Context Menu */}
            {!hideEditorUI && (
                <ContextMenu
                    visible={contextMenu.visible}
                    position={{ x: contextMenu.x, y: contextMenu.y }}
                    onClose={closeContextMenu}
                    targetNodeId={nodeId}
                />
            )}
        </>
    );
};


// Separate StyleEditor component to prevent recreation
const StyleEditorModal = ({ 
    selectedElement, 
    setSelectedElement, 
    setProp, 
    editingState, 
    setEditingState, 
    setIsAdjusting,
    isAdjusting,
    createProductItem,
    formatPrice,
    availableProducts = [],
    availableCategories = [],
    availableCollections = [],
    showAllWhenNoSelection = true,
    disableMockFallback = false,
    // debugProducts removed
    // All style props passed as props
    ...styleProps
}) => {
    // Get current value for any prop
    const getCurrentValue = (prop) => {
        return editingState.tempValues[prop] !== undefined 
            ? editingState.tempValues[prop] 
            : styleProps[prop];
    };

    const parsePixelValue = (value) => {
        if (typeof value === 'string' && value.endsWith('px')) {
            return parseInt(value.slice(0, -2)) || 0;
        }
        return parseInt(value) || 0;
    };

    const fontOptions = [
        { label: 'Arial', value: 'Arial, sans-serif' },
        { label: 'Helvetica', value: 'Helvetica, sans-serif' },
        { label: 'Times New Roman', value: 'Times New Roman, serif' },
        { label: 'Georgia', value: 'Georgia, serif' },
        { label: 'Courier New', value: 'Courier New, monospace' },
        { label: 'Verdana', value: 'Verdana, sans-serif' },
        { label: 'Trebuchet MS', value: 'Trebuchet MS, sans-serif' },
        { label: 'Impact', value: 'Impact, sans-serif' },
        { label: 'Comic Sans MS', value: 'Comic Sans MS, cursive' },
        { label: 'Palatino', value: 'Palatino, serif' },
        { label: 'Lucida Console', value: 'Lucida Console, monospace' },
        { label: 'Tahoma', value: 'Tahoma, sans-serif' }
    ];

    const handleSliderStart = (prop) => {
        setEditingState(prev => ({
            ...prev,
            activeSlider: prop
        }));
        setIsAdjusting(true);
    };

    const handleSliderChange = (prop, value) => {
        setEditingState(prev => ({
            ...prev,
            tempValues: {
                ...prev.tempValues,
                [prop]: value
            }
        }));
    };

    const handleSliderEnd = (prop, value) => {
        setProp(props => props[prop] = value);
        setEditingState(prev => ({
            ...prev,
            activeSlider: null,
            tempValues: {
                ...prev.tempValues,
                [prop]: undefined
            }
        }));
        setIsAdjusting(false);
    };

    const handleColorChange = (prop, value) => {
        setProp(props => props[prop] = value);
    };

    const renderSlider = (label, prop, min = 0, max = 500, step = 1, suffix = 'px') => {
        const currentValue = getCurrentValue(prop);
        const numericValue = parsePixelValue(currentValue);

        return (
            <div style={{ marginBottom: 16 }} key={`slider-${prop}`}>
                <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 8
                }}>
                    <label style={{ fontSize: '13px', fontWeight: '500', color: '#333' }}>
                        {label}
                    </label>
                    <span style={{
                        fontSize: '12px',
                        color: '#666',
                        backgroundColor: '#f5f5f5',
                        padding: '2px 6px',
                        borderRadius: '4px',
                        minWidth: '50px',
                        textAlign: 'center'
                    }}>
                        {numericValue}{suffix}
                    </span>
                </div>
                <div onMouseDown={(e) => e.stopPropagation()}>
                    <Slider
                        min={min}
                        max={max}
                        step={step}
                        value={numericValue}
                        onChangeStart={() => handleSliderStart(prop)}
                        onChange={(value) => handleSliderChange(prop, `${value}${suffix}`)}
                        onChangeComplete={(value) => handleSliderEnd(prop, `${value}${suffix}`)}
                        tooltip={{ formatter: (value) => `${value}${suffix}` }}
                        style={{ margin: '0 4px' }}
                    />
                </div>
            </div>
        );
    };

    const renderColorPicker = (label, prop) => {
        const currentValue = getCurrentValue(prop);

        return (
            <div style={{ marginBottom: 16 }} key={`color-${prop}`}>
                <label style={{
                    display: 'block',
                    fontSize: '13px',
                    fontWeight: '500',
                    color: '#333',
                    marginBottom: 8
                }}>
                    {label}
                </label>
                <div 
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        padding: '6px',
                        border: '1px solid #d9d9d9',
                        borderRadius: '6px',
                        backgroundColor: '#fff'
                    }}
                    onMouseDown={(e) => e.stopPropagation()}
                >
                    <input
                        type="color"
                        value={currentValue}
                        onChange={(e) => handleColorChange(prop, e.target.value)}
                        style={{
                            width: 32,
                            height: 32,
                            border: 'none',
                            borderRadius: '4px',
                            cursor: 'pointer'
                        }}
                    />
                    <span style={{
                        fontSize: '12px',
                        color: '#666',
                        fontFamily: 'monospace'
                    }}>
                        {currentValue}
                    </span>
                </div>
            </div>
        );
    };

    const renderFontDropdown = (label, prop) => {
        const currentValue = getCurrentValue(prop);

        return (
            <div style={{ marginBottom: 16 }} key={`font-${prop}`}>
                <label style={{
                    display: 'block',
                    fontSize: '13px',
                    fontWeight: '500',
                    color: '#333',
                    marginBottom: 8
                }}>
                    {label}
                </label>
                <div onMouseDown={(e) => e.stopPropagation()}>
                    <Select
                        size="middle"
                        style={{ width: '100%' }}
                        value={currentValue}
                        onChange={(value) => setProp(props => props[prop] = value)}
                        options={fontOptions}
                        getPopupContainer={(trigger) => trigger.parentElement}
                    />
                </div>
            </div>
        );
    };

    const renderDropdown = (label, prop, options) => {
        const currentValue = getCurrentValue(prop);

        return (
            <div style={{ marginBottom: 16 }} key={`dropdown-${prop}`}>
                <label style={{
                    display: 'block',
                    fontSize: '13px',
                    fontWeight: '500',
                    color: '#333',
                    marginBottom: 8
                }}>
                    {label}
                </label>
                <div onMouseDown={(e) => e.stopPropagation()}>
                    <Select
                        size="middle"
                        style={{ width: '100%' }}
                        value={currentValue}
                        onChange={(value) => setProp(props => props[prop] = value)}
                        options={options}
                        getPopupContainer={(trigger) => trigger.parentElement}
                    />
                </div>
            </div>
        );
    };

    const renderButtonGroup = (label, prop, options) => {
        const currentValue = getCurrentValue(prop);

        return (
            <div style={{ marginBottom: 16 }} key={`buttongroup-${prop}`}>
                <label style={{
                    display: 'block',
                    fontSize: '13px',
                    fontWeight: '500',
                    color: '#333',
                    marginBottom: 8
                }}>
                    {label}
                </label>
                <div 
                    style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(80px, 1fr))',
                        gap: 6
                    }}
                    onMouseDown={(e) => e.stopPropagation()}
                >
                    {options.map(option => (
                        <Button
                            key={option.value}
                            size="small"
                            type={currentValue === option.value ? 'primary' : 'default'}
                            onClick={() => setProp(props => props[prop] = option.value)}
                            onMouseDown={(e) => e.stopPropagation()}
                            style={{
                                fontSize: '11px',
                                height: '28px'
                            }}
                        >
                            {option.label}
                        </Button>
                    ))}
                </div>
            </div>
        );
    };

    return (
        <div style={{ display: 'grid', gridTemplateColumns: '400px 1fr 350px', gap: 24, height: '70vh' }}>
            {/* Left Panel - Configuration */}
            <div style={{ borderRight: '1px solid #e8e8e8', paddingRight: 24 }}>
                <div style={{ height: '100%', overflowY: 'auto', paddingRight: 8 }}>
                    {/* Products Selection */}
                    <div style={{ marginBottom: 24 }}>
                        <h3 style={{ margin: '0 0 12px 0', fontSize: '16px', fontWeight: '600' }}>
                            Products
                        </h3>
                        <Select
                            mode="multiple"
                            style={{ width: '100%' }}
                            placeholder={availableProducts.length ? "Select individual products" : "No products available"}
                            value={styleProps.selectedProducts}
                            onChange={(value) => setProp(props => props.selectedProducts = value)}
                            options={availableProducts.map(product => ({
                                label: `${product.name} - ${formatPrice(product.price)}`,
                                value: product.id
                            }))}
                            disabled={!availableProducts.length}
                        />
                    </div>

                    {/* Categories */}
                    <div style={{ marginBottom: 24 }}>
                        <h3 style={{ margin: '0 0 12px 0', fontSize: '16px', fontWeight: '600' }}>
                            Categories
                        </h3>
                        <Select
                            mode="multiple"
                            style={{ width: '100%' }}
                            placeholder={availableCategories.length ? "Select categories" : "No categories"}
                            value={styleProps.selectedCategories}
                            onChange={(value) => setProp(props => props.selectedCategories = value)}
                            options={availableCategories.map(category => ({
                                label: `${category.name} (${category.count} items)` ,
                                value: category.id
                            }))}
                            disabled={!availableCategories.length}
                        />
                    </div>

                    {/* Collections */}
                    <div style={{ marginBottom: 24 }}>
                        <h3 style={{ margin: '0 0 12px 0', fontSize: '16px', fontWeight: '600' }}>
                            Collections
                        </h3>
                    {/* Behavior Toggle */}
                    <div style={{ marginBottom: 24 }}>
                        <h3 style={{ margin: '0 0 12px 0', fontSize: '16px', fontWeight: '600' }}>
                            Display Behavior
                        </h3>
                        <div style={{ display:'flex', alignItems:'center', gap:12 }}>
                            <Switch
                                checked={showAllWhenNoSelection}
                                onChange={(val) => setProp(p => p.showAllWhenNoSelection = val)}
                                size="small"
                            />
                            <span style={{ fontSize:12, color:'#555' }}>Show all products when no filters selected</span>
                        </div>
                        <div style={{ display:'flex', alignItems:'center', gap:12, marginTop:12 }}>
                            <Switch
                                checked={disableMockFallback}
                                onChange={(val) => setProp(p => p.disableMockFallback = val)}
                                size="small"
                            />
                            <span style={{ fontSize:12, color:'#555' }}>Hide the sample products shown while my shop is empty</span>
                        </div>
                        {/* debug logging toggle removed */}
                    </div>
                        <Select
                            mode="multiple"
                            style={{ width: '100%' }}
                            placeholder={availableCollections.length ? "Select collections" : "No collections"}
                            value={styleProps.selectedCollections}
                            onChange={(value) => setProp(props => props.selectedCollections = value)}
                            options={availableCollections.map(collection => ({
                                label: `${collection.name} (${collection.count} items)` ,
                                value: collection.id
                            }))}
                            disabled={!availableCollections.length}
                        />
                    </div>
                </div>
            </div>

            {/* Center Panel - Live Preview */}
            <div style={{
                display: 'flex',
                flexDirection: 'column',
                borderRight: '1px solid #e8e8e8',
                paddingRight: 24
            }}>
                <h3 style={{
                    margin: '0 0 16px 0',
                    fontSize: '16px',
                    fontWeight: '600',
                    textAlign: 'center'
                }}>
                    Live Preview
                </h3>
                <div style={{
                    flex: 1,
                    border: '1px solid #e8e8e8',
                    borderRadius: '12px',
                    padding: '24px',
                    backgroundColor: '#f9f9f9',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    overflow: 'auto'
                }}>
                    <div style={{ transform: 'scale(0.8)', transformOrigin: 'center' }}>
                        {!isAdjusting && availableProducts.length > 0 && createProductItem(availableProducts[0])}
                        {isAdjusting && (
                            <div style={{
                                width: styleProps.itemWidth,
                                height: '400px',
                                backgroundColor: '#f0f0f0',
                                borderRadius: styleProps.itemBorderRadius,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: '14px',
                                color: '#666'
                            }}>
                                Adjusting...
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Right Panel - Style Editor */}
            <div>
                <h3 style={{
                    margin: '0 0 16px 0',
                    fontSize: '16px',
                    fontWeight: '600'
                }}>
                    Style Controls
                </h3>
                <div style={{ height: '100%', overflowY: 'auto', padding: '0 4px' }}>
                    {/* Element Selector */}
                    <div style={{ marginBottom: 24 }}>
                        <h3 style={{ margin: '0 0 12px 0', fontSize: '16px', fontWeight: '600' }}>
                            Edit Element
                        </h3>
                        <div onMouseDown={(e) => e.stopPropagation()}>
                            <Select
                                style={{ width: '100%' }}
                                size="large"
                                value={selectedElement}
                                onChange={setSelectedElement}
                                getPopupContainer={(trigger) => trigger.parentElement}
                                options={[
                                    { label: '📦 Container', value: 'container' },
                                    { label: '🖼️ Image', value: 'image' },
                                    { label: '📝 Title', value: 'title' },
                                    { label: '💰 Price', value: 'price' },
                                    { label: '🛒 Button', value: 'button' },
                                    { label: '🏷️ Badge', value: 'badge' },
                                    { label: '♡ Wishlist', value: 'wishlist' }
                                ]}
                            />
                        </div>
                    </div>

                    {/* Style Sections */}
                    {selectedElement === 'container' && (
                        <div style={{ backgroundColor: '#fff', padding: '20px', borderRadius: '8px', border: '1px solid #e8e8e8' }}>
                            <h4 style={{ margin: '0 0 16px 0', fontSize: '14px', fontWeight: '600', color: '#333' }}>
                                📦 Container Styles
                            </h4>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                                <div>
                                    {renderSlider('Width', 'itemWidth', 200, 500, 10)}
                                    {renderSlider('Padding', 'itemPadding', 0, 50, 2)}
                                    {renderSlider('Gap', 'itemGap', 0, 30, 2)}
                        {renderSlider('X (Left)', 'left', -500, 500, 1)}
                        {renderSlider('Y (Top)', 'top', -500, 500, 1)}
                                </div>
                                <div>
                                    {renderColorPicker('Background', 'itemBackgroundColor')}
                                    {renderSlider('Border Radius', 'itemBorderRadius', 0, 50, 1)}
                        {renderButtonGroup('Position', 'position', [
                                        { label: 'Relative', value: 'relative' },
                                        { label: 'Absolute', value: 'absolute' }
                                    ])}
                                </div>
                            </div>
                        </div>
                    )}

                    {selectedElement === 'image' && (
                        <div style={{ backgroundColor: '#fff', padding: '20px', borderRadius: '8px', border: '1px solid #e8e8e8' }}>
                            <h4 style={{ margin: '0 0 16px 0', fontSize: '14px', fontWeight: '600', color: '#333' }}>
                                🖼️ Image Styles
                            </h4>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                                <div>
                                    {renderSlider('Height', 'imageHeight', 150, 400, 10)}
                                    {renderSlider('Border Radius', 'imageBorderRadius', 0, 50, 1)}
                                </div>
                                <div>
                                    {renderSlider('Margin Bottom', 'imageMarginBottom', 0, 30, 2)}
                                    {renderDropdown('Object Fit', 'imageObjectFit', [
                                        { label: 'Cover', value: 'cover' },
                                        { label: 'Contain', value: 'contain' },
                                        { label: 'Fill', value: 'fill' },
                                        { label: 'Scale Down', value: 'scale-down' }
                                    ])}
                                </div>
                            </div>
                        </div>
                    )}

                    {selectedElement === 'title' && (
                        <div style={{ backgroundColor: '#fff', padding: '20px', borderRadius: '8px', border: '1px solid #e8e8e8' }}>
                            <h4 style={{ margin: '0 0 16px 0', fontSize: '14px', fontWeight: '600', color: '#333' }}>
                                📝 Title Styles
                            </h4>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                                <div>
                                    {renderSlider('Font Size', 'titleFontSize', 10, 32, 1)}
                                    {renderSlider('Line Height', 'titleLineHeight', 1, 3, 0.1, '')}
                                    {renderColorPicker('Color', 'titleColor')}
                                </div>
                                <div>
                                    {renderFontDropdown('Font Family', 'titleFontFamily')}
                                    {renderSlider('Margin Bottom', 'titleMarginBottom', 0, 20, 1)}
                                </div>
                            </div>
                            {renderButtonGroup('Font Weight', 'titleFontWeight', [
                                { label: '300', value: '300' },
                                { label: '400', value: '400' },
                                { label: '500', value: '500' },
                                { label: '600', value: '600' },
                                { label: '700', value: '700' },
                                { label: 'Bold', value: 'bold' }
                            ])}
                        </div>
                    )}

                    {selectedElement === 'price' && (
                        <div style={{ backgroundColor: '#fff', padding: '20px', borderRadius: '8px', border: '1px solid #e8e8e8' }}>
                            <h4 style={{ margin: '0 0 16px 0', fontSize: '14px', fontWeight: '600', color: '#333' }}>
                                💰 Price Styles
                            </h4>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                                <div>
                                    <h5 style={{ margin: '0 0 12px 0', fontSize: '13px', fontWeight: '600', color: '#555' }}>
                                        Current Price
                                    </h5>
                                    {renderSlider('Font Size', 'priceFontSize', 12, 28, 1)}
                                    {renderFontDropdown('Font Family', 'priceFontFamily')}
                                    {renderColorPicker('Color', 'priceColor')}
                                    {renderSlider('Gap', 'priceGap', 4, 20, 1)}
                                </div>
                                <div>
                                    <h5 style={{ margin: '0 0 12px 0', fontSize: '13px', fontWeight: '600', color: '#555' }}>
                                        Original Price
                                    </h5>
                                    {renderSlider('Font Size', 'originalPriceFontSize', 10, 20, 1)}
                                    {renderFontDropdown('Font Family', 'originalPriceFontFamily')}
                                    {renderColorPicker('Color', 'originalPriceColor')}
                                </div>
                            </div>
                            {renderButtonGroup('Font Weight', 'priceFontWeight', [
                                { label: 'Normal', value: 'normal' },
                                { label: '500', value: '500' },
                                { label: '600', value: '600' },
                                { label: '700', value: '700' },
                                { label: 'Bold', value: 'bold' }
                            ])}
                        </div>
                    )}

                    {selectedElement === 'button' && (
                        <div style={{ backgroundColor: '#fff', padding: '20px', borderRadius: '8px', border: '1px solid #e8e8e8' }}>
                            <h4 style={{ margin: '0 0 16px 0', fontSize: '14px', fontWeight: '600', color: '#333' }}>
                                🛒 Button Styles
                            </h4>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                                <div>
                                    {renderColorPicker('Background', 'buttonBackgroundColor')}
                                    {renderSlider('Border Radius', 'buttonBorderRadius', 0, 25, 1)}
                                    {renderSlider('Font Size', 'buttonFontSize', 10, 20, 1)}
                                    {renderSlider('Margin Top', 'buttonMarginTop', 0, 20, 1)}
                                </div>
                                <div>
                                    {renderColorPicker('Text Color', 'buttonColor')}
                                    {renderFontDropdown('Font Family', 'buttonFontFamily')}
                                </div>
                            </div>
                            <div>
                                <label style={{
                                    display: 'block',
                                    fontSize: '13px',
                                    fontWeight: '500',
                                    color: '#333',
                                    marginBottom: 8
                                }}>
                                    Padding
                                </label>
                                <div 
                                    style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}
                                    onMouseDown={(e) => e.stopPropagation()}
                                >
                                    {[
                                        { label: 'XS', value: '8px 12px' },
                                        { label: 'SM', value: '10px 14px' },
                                        { label: 'MD', value: '12px 16px' },
                                        { label: 'LG', value: '14px 20px' }
                                    ].map(option => (
                                        <Button
                                            key={option.value}
                                            size="small"
                                            type={styleProps.buttonPadding === option.value ? 'primary' : 'default'}
                                            onClick={() => setProp(props => props.buttonPadding = option.value)}
                                            onMouseDown={(e) => e.stopPropagation()}
                                            style={{ fontSize: '10px', height: '28px' }}
                                        >
                                            {option.label}
                                        </Button>
                                    ))}
                                </div>
                            </div>
                            {renderButtonGroup('Font Weight', 'buttonFontWeight', [
                                { label: 'Normal', value: 'normal' },
                                { label: '500', value: '500' },
                                { label: '600', value: '600' },
                                { label: 'Bold', value: 'bold' }
                            ])}
                        </div>
                    )}

                    {selectedElement === 'badge' && (
                        <div style={{ backgroundColor: '#fff', padding: '20px', borderRadius: '8px', border: '1px solid #e8e8e8' }}>
                            <h4 style={{ margin: '0 0 16px 0', fontSize: '14px', fontWeight: '600', color: '#333' }}>
                                🏷️ Badge Styles
                            </h4>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                                <div>
                                    {renderColorPicker('Background', 'badgeBackgroundColor')}
                                    {renderSlider('Font Size', 'badgeFontSize', 8, 16, 1)}
                                    {renderSlider('Border Radius', 'badgeBorderRadius', 0, 15, 1)}
                                </div>
                                <div>
                                    {renderColorPicker('Text Color', 'badgeColor')}
                                    {renderFontDropdown('Font Family', 'badgeFontFamily')}
                                </div>
                            </div>
                            <div>
                                <label style={{
                                    display: 'block',
                                    fontSize: '13px',
                                    fontWeight: '500',
                                    color: '#333',
                                    marginBottom: 8
                                }}>
                                    Padding
                                </label>
                                <div 
                                    style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}
                                    onMouseDown={(e) => e.stopPropagation()}
                                >
                                    {[
                                        { label: 'XS', value: '2px 6px' },
                                        { label: 'SM', value: '4px 8px' },
                                        { label: 'MD', value: '6px 10px' }
                                    ].map(option => (
                                        <Button
                                            key={option.value}
                                            size="small"
                                            type={styleProps.badgePadding === option.value ? 'primary' : 'default'}
                                            onClick={() => setProp(props => props.badgePadding = option.value)}
                                            onMouseDown={(e) => e.stopPropagation()}
                                            style={{ fontSize: '10px', height: '28px' }}
                                        >
                                            {option.label}
                                        </Button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}

                    {selectedElement === 'wishlist' && (
                        <div style={{ backgroundColor: '#fff', padding: '20px', borderRadius: '8px', border: '1px solid #e8e8e8' }}>
                            <h4 style={{ margin: '0 0 16px 0', fontSize: '14px', fontWeight: '600', color: '#333' }}>
                                ♡ Wishlist Button
                            </h4>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                                <div>
                                    {renderColorPicker('Background', 'wishlistBackgroundColor')}
                                    {renderSlider('Size', 'wishlistSize', 24, 48, 2)}
                                </div>
                                <div>
                                    {renderColorPicker('Icon Color', 'wishlistColor')}
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

// Craft.js configuration
ShopFlexBox.craft = {
    displayName: "ShopBox",
    // Mark as a Craft canvas so other nodes can be dropped inside if allowed by rules
    canvas: true,
    props: {
    // Container Positioning (align with Box)
    position: "relative",
    top: 0,
    left: 0,
        selectedProducts: [],
        selectedCategories: [],
        selectedCollections: [],
        baseUrl: "shop.com/shop",
        linkType: "name",
        showDiscount: true,
        showQuickAdd: true,
        showWishlist: true,
    showAllWhenNoSelection: true,
    disableMockFallback: false,
    // debugProducts removed
        autoSlide: false,
        slideInterval: 3000,
        width: "auto",
        height: "auto",
        minWidth: "auto",
        maxWidth: "",
        minHeight: "auto",
        maxHeight: "",
        display: "flex",
        flexDirection: "row",
        flexWrap: "wrap",
        justifyContent: "flex-start",
        alignItems: "stretch",
        gap: 20,
        padding: 20,
        backgroundColor: "transparent",
        borderRadius: 8,
        className: "",

        // Product Item Styling
        itemWidth: "280px",
        itemBackgroundColor: "white",
        itemBorderRadius: "8px",
        itemBoxShadow: "0 2px 8px rgba(0,0,0,0.1)",
        itemPadding: "16px",
        itemGap: "8px",
        itemBorder: "none",

        // Image Styling
        imageHeight: "200px",
        imageBorderRadius: "8px",
        imageObjectFit: "cover",
        imageMarginBottom: "12px",

        // Title Styling
        titleFontSize: "16px",
        titleFontWeight: "600",
        titleFontFamily: "Arial, sans-serif",
        titleColor: "#333",
        titleLineHeight: "1.4",
        titleMarginBottom: "8px",

        // Price Styling
        priceFontSize: "18px",
        priceFontFamily: "Arial, sans-serif",
        priceColor: "#ff4d4f",
        priceFontWeight: "bold",
        originalPriceFontSize: "14px",
        originalPriceFontFamily: "Arial, sans-serif",
        originalPriceColor: "#999",
        priceGap: "8px",

        // Button Styling
        buttonBackgroundColor: "#000",
        buttonColor: "white",
        buttonFontFamily: "Arial, sans-serif",
        buttonBorderRadius: "6px",
        buttonPadding: "12px 16px",
        buttonFontSize: "14px",
        buttonFontWeight: "500",
        buttonBorder: "none",
        buttonMarginTop: "8px",

        // Badge Styling
        badgeBackgroundColor: "#ff4d4f",
        badgeColor: "white",
        badgeFontSize: "12px",
        badgeFontFamily: "Arial, sans-serif",
        badgePadding: "4px 8px",
        badgeBorderRadius: "4px",

        // Wishlist Styling
        wishlistBackgroundColor: "rgba(255,255,255,0.9)",
        wishlistSize: "32px",
        wishlistColor: "#333"
    },
    rules: {
        canDrag: () => true,
        canDrop: () => true,
        // Allow moving other nodes into this container similar to Box
        canMoveIn: () => true,
        canMoveOut: () => true,
    },
    related: {
        styleMenu: {
            supportedProps: [
                'width', 'height', 'display', 'flexDirection', 'flexWrap',
                'justifyContent', 'alignItems', 'gap', 'padding',
                'backgroundColor', 'borderRadius', 'className'
            ]
        }
    }
};