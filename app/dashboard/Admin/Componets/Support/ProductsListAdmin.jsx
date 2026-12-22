import { AUTH } from '@/Firebase'
import { onAuthStateChanged } from 'firebase/auth'
import { useEffect, useMemo, useState } from 'react'
import { collection, onSnapshot, orderBy, query, where } from 'firebase/firestore'
import { db as DATABASE } from '@/lib/firebase'
import { Button, InputNumber, Select, Skeleton } from 'antd'
import { Search, X } from 'lucide-react'
import { namesOf } from '@/lib/productForm'
import { available } from '@/lib/selling'
import { NO_PICTURE } from '@/lib/shopShelf'

// What a row says about stock: a number, or null when the shop does not count it.
const stockOf = (product) => {
    const variants = product.hasVariants ? product.variants || [] : [];
    const counts = (variants.length ? variants : [undefined]).map((variant) => available(product, variant));
    return counts.includes(null) ? null : counts.reduce((sum, left) => sum + left, 0);
};

// `onOpen` is given the product to edit.
function ProductsListAdmin({ onOpen, onAdd }) {
    const [products, setProducts] = useState([])
    const [loaded, setLoaded] = useState(false)
    // Filters & sorting
    const [search, setSearch] = useState('')
    const [status, setStatus] = useState('all') // all | active | draft
    const [stock, setStock] = useState('all')   // all | in | out
    const [category, setCategory] = useState('all')
    const [tags, setTags] = useState([])        // array of tag strings
    const [priceMin, setPriceMin] = useState()
    const [priceMax, setPriceMax] = useState()
    const [sort, setSort] = useState('newest')  // newest | oldest | name-asc | name-desc | stock-desc | stock-asc | price-asc | price-desc
    const [page, setPage] = useState(1)
    const [pageSize, setPageSize] = useState(20)

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(AUTH, async (currentUser) => {
            if (!currentUser) return;
            const q = query(
                collection(DATABASE, 'products'),
                where('userId', '==', currentUser.uid),
                orderBy('created', 'desc')
            );
            const off = onSnapshot(q, (snap) => {
                const rows = snap.docs.map(d => {
                    const i = d.data();
                    const ts = i.created;
                    const ms = ts?.toMillis ? ts.toMillis() : (ts?.seconds ? (ts.seconds * 1000 + (ts.nanoseconds || 0) / 1e6) : Date.now());
                    return ({ id: d.id, ...i, created: ms });
                });
                setProducts(rows);
                setLoaded(true);

                // Deep-link: if a product id was requested, open it once when available
                try {
                    const openId = localStorage.getItem('admin.product.openId');
                    if (openId) {
                        const found = rows.find(r => r.id === openId);
                        if (found) {
                            onOpen(found);
                            localStorage.removeItem('admin.product.openId');
                        }
                    }
                } catch {}
            });
            return () => off();
        });
        return () => unsubscribe();
    }, [])

    const categories = useMemo(() => {
        const set = new Set()
        products.forEach(p => { const c = p?.metadata?.category; if (c) set.add(c) })
        return ['all', ...Array.from(set)]
    }, [products])

    const allTags = useMemo(() => {
        const set = new Set()
        products.forEach(p => {
            namesOf(p?.metadata?.tags).forEach(tag => set.add(tag))
        })
        return Array.from(set)
    }, [products])

    const getPrice = (item) => {
        const p = item?.price ?? item?.metadata?.price ?? item?.metadata?.amount
        const n = Number(p)
        return Number.isFinite(n) ? n : 0
    }

    const formatMoney = (amount, currency = 'USD') => {
        try {
            return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount)
        } catch {
            return `$${amount}`
        }
    }

    const filtered = useMemo(() => {
        let rows = [...products]
        // status filter
        if (status !== 'all') rows = rows.filter(r => status === 'active' ? !!r.active : !r.active)
        // category filter
        if (category !== 'all') rows = rows.filter(r => (r?.metadata?.category || '') === category)
        // tags filter (OR match)
        if (Array.isArray(tags) && tags.length > 0) {
            rows = rows.filter(r => {
                return namesOf(r?.metadata?.tags).some(tag => tags.includes(tag))
            })
        }
        // stock filter
        if (stock !== 'all') rows = rows.filter(r => {
            return stock === 'in' ? stockOf(r) !== 0 : stockOf(r) === 0
        })
        // price range
        rows = rows.filter(r => {
            const price = getPrice(r)
            if (typeof priceMin === 'number' && price < priceMin) return false
            if (typeof priceMax === 'number' && price > priceMax) return false
            return true
        })
        // search
        if (search.trim()) {
            const q = search.trim().toLowerCase()
            rows = rows.filter(r => {
                const name = (r.name || '').toLowerCase()
                const cat = (r?.metadata?.category || '').toLowerCase()
                return name.includes(q) || cat.includes(q)
            })
        }
        // sort
        rows.sort((a, b) => {
            switch (sort) {
                case 'oldest': return (a.created || 0) - (b.created || 0)
                case 'name-asc': return (a.name || '').localeCompare(b.name || '')
                case 'name-desc': return (b.name || '').localeCompare(a.name || '')
                case 'stock-asc': return (stockOf(a) ?? Infinity) - (stockOf(b) ?? Infinity) || 0
                case 'stock-desc': return (stockOf(b) ?? Infinity) - (stockOf(a) ?? Infinity) || 0
                case 'price-asc': return getPrice(a) - getPrice(b)
                case 'price-desc': return getPrice(b) - getPrice(a)
                case 'newest':
                default: return (b.created || 0) - (a.created || 0)
            }
        })
        return rows
    }, [products, search, status, stock, category, tags, priceMin, priceMax, sort])

    // Pagination
    const total = filtered.length
    const totalPages = Math.max(1, Math.ceil(total / pageSize))
    const currentPage = Math.min(page, totalPages)
    const start = (currentPage - 1) * pageSize
    const end = start + pageSize
    const pageRows = filtered.slice(start, end)

    if (!loaded) return <Skeleton active paragraph={{ rows: 6 }} />
    if (!products.length) return (
        <div className='py-12 text-center'>
            <p className='font-medium'>Nothing in your shop yet</p>
            <p className='mt-1 mb-4 text-sm text-ink-soft'>Add a product and it shows in the shop on your site.</p>
            <Button type='primary' onClick={onAdd}>Add product</Button>
        </div>
    )

    return (
        <div>
            <Button type='primary' className='mb-6!' onClick={onAdd}>Add product</Button>
            {/* Toolbar */}
            <div className='mb-2 flex flex-wrap items-center gap-2 justify-between'>
                <div className='relative w-60 md:w-72'>
                    <Search size={16} className='absolute left-2 top-1/2 -translate-y-1/2 text-ink-faint pointer-events-none' />
                    <input
                        type='text'
                        value={search}
                        onChange={(e)=> setSearch(e.target.value)}
                        onKeyDown={(e)=> { if (e.key === 'Escape') setSearch('') }}
                        placeholder='Search products…'
                        aria-label='Search products'
                        className='w-full h-8 pl-8 pr-8 rounded-md bg-panel text-ink  border border-line  focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent transition'
                    />
                    {search && (
                        <button
                            type='button'
                            aria-label='Clear search'
                            onClick={()=> setSearch('')}
                            className='absolute right-1.5 top-1/2 -translate-y-1/2 w-6 h-6 inline-flex items-center justify-center rounded hover:bg-sunken text-ink-soft'
                        >
                            <X size={14} />
                        </button>
                    )}
                </div>
                <div className='flex flex-wrap items-center gap-2'>
                    <Select
                        size='small'
                        value={status}
                        onChange={setStatus}
                        options={[
                            { label: 'Any status', value: 'all' },
                            { label: 'On sale', value: 'active' },
                            { label: 'Draft', value: 'draft' },
                        ]}
                        className='w-28'
                    />
                    <Select
                        size='small'
                        value={stock}
                        onChange={setStock}
                        options={[
                            { label: 'Any stock', value: 'all' },
                            { label: 'In stock', value: 'in' },
                            { label: 'Out of stock', value: 'out' },
                        ]}
                        className='w-28'
                    />
                    <Select
                        size='small'
                        value={category}
                        onChange={setCategory}
                        options={categories.map(c => ({ label: c === 'all' ? 'All categories' : c, value: c }))}
                        className='w-36'
                    />
                    <Select
                        mode='multiple'
                        size='small'
                        value={tags}
                        onChange={setTags}
                        placeholder='Tags'
                        options={allTags.map(t => ({ label: t, value: t }))}
                        className='min-w-[8rem] max-w-[14rem]'
                    />
                    <div className='flex items-center gap-1 text-ink-soft'>
                        <span className='text-xs'>Price</span>
                        <InputNumber
                            size='small'
                            min={0}
                            placeholder='min'
                            value={priceMin}
                            onChange={setPriceMin}
                            className='w-20 [&_.ant-input-number-input]:text-xs'
                        />
                        <span className='text-xs'>–</span>
                        <InputNumber
                            size='small'
                            min={0}
                            placeholder='max'
                            value={priceMax}
                            onChange={setPriceMax}
                            className='w-20 [&_.ant-input-number-input]:text-xs'
                        />
                    </div>
                    <Select
                        size='small'
                        value={sort}
                        onChange={setSort}
                        options={[
                            { label: 'Newest', value: 'newest' },
                            { label: 'Oldest', value: 'oldest' },
                            { label: 'Name A–Z', value: 'name-asc' },
                            { label: 'Name Z–A', value: 'name-desc' },
                            { label: 'Most stock', value: 'stock-desc' },
                            { label: 'Least stock', value: 'stock-asc' },
                            { label: 'Lowest price', value: 'price-asc' },
                            { label: 'Highest price', value: 'price-desc' },
                        ]}
                        className='w-40'
                    />
                    <button
                        type='button'
                        onClick={() => { setSearch(''); setStatus('all'); setStock('all'); setCategory('all'); setTags([]); setPriceMin(); setPriceMax(); setSort('newest'); setPage(1); }}
                        className='h-7 px-3 rounded-md text-xs bg-panel hover:bg-sunken text-ink-soft border border-line'
                        aria-label='Clear all filters'
                    >
                        Clear
                    </button>
                </div>
            </div>

            <div>
            {pageRows.map(item => {
                const variants = item.hasVariants ? item.variants || [] : []
                const image = variants.find(v => v?.image)?.image || item.images?.[0] || NO_PICTURE
                const left = stockOf(item)
                const price = getPrice(item)

                return (
                    <button
                        key={item.id}
                        type='button'
                        onClick={() => onOpen(item)}
                        className='grid grid-cols-[1fr_auto_auto] items-center mt-2 w-full text-left bg-panel hover:bg-sunken border border-line rounded-lg px-3 py-2 transition focus-visible:outline-2 focus-visible:outline-accent'
                    >
                        <div className='flex items-center gap-3 min-w-0'>
                            <img className='rounded-lg object-cover h-12 w-12 border border-line' src={image} alt='' />
                            <div className='flex flex-col min-w-0'>
                                <p className='font-medium truncate'>{item.name}</p>
                                {variants.length > 0 && (
                                    <span className='text-xs text-ink-soft truncate'>
                                        {variants.slice(0, 2).map(v => v.title || 'Variant').join(', ')}
                                        {variants.length > 2 ? ` and ${variants.length - 2} more` : ''}
                                    </span>
                                )}
                            </div>
                        </div>
                        <div className='pl-3'>
                            <span className={`inline-flex items-center justify-center rounded-full h-7 px-3 text-xs font-medium border ${item.active ? 'text-good border-good/40' : 'text-ink-soft border-line'}`}>
                                {item.active ? 'On sale' : 'Draft'}
                            </span>
                        </div>
                        <div className='w-28 text-right text-sm'>
                            <div>{price > 0 ? formatMoney(price, item.currency || 'USD') : 'No price'}</div>
                            <div className={`text-xs mt-0.5 ${left === 0 ? 'text-bad' : 'text-ink-soft'}`}>
                                {left === null ? 'Stock not counted' : left === 0 ? 'Sold out' : `${left} in stock`}
                            </div>
                        </div>
                    </button>
                )
            })}
            {filtered.length === 0 && (
                <div className='mt-8 text-center text-ink-soft text-sm'>No products match your filters.</div>
            )}
            </div>

            {/* Pagination footer */}
            <div className='mt-2 flex items-center justify-between text-xs text-ink-soft'>
                <div>
                    {total > 0 ? (
                        <span>Showing {Math.min(total, start + 1)}–{Math.min(total, end)} of {total}</span>
                    ) : null}
                </div>
                <div className='flex items-center gap-2'>
                    <Select
                        size='small'
                        value={pageSize}
                        onChange={(v) => { setPageSize(v); setPage(1); }}
                        options={[10, 20, 50, 100].map(n => ({ label: `${n}/page`, value: n }))}
                        className='w-24'
                    />
                    <button
                        type='button'
                        onClick={() => setPage(p => Math.max(1, p - 1))}
                        disabled={currentPage <= 1}
                        className='h-7 px-3 rounded-md bg-panel enabled:hover:bg-sunken disabled:opacity-40 border border-line'
                    >
                        Prev
                    </button>
                    <span className='min-w-[3.5rem] text-center'>{currentPage} / {totalPages}</span>
                    <button
                        type='button'
                        onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                        disabled={currentPage >= totalPages}
                        className='h-7 px-3 rounded-md bg-panel enabled:hover:bg-sunken disabled:opacity-40 border border-line'
                    >
                        Next
                    </button>
                </div>
            </div>
        </div>
    )
}

export default ProductsListAdmin