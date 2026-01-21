// Shopify Store URL Analysis
const shopifyUrlInput = document.getElementById('shopify-url');
const analyzeBtn = document.getElementById('analyze-btn');
const reviewsSection = document.getElementById('reviews-section');
const reviewsGrid = document.getElementById('reviews-grid');

// Data from backend
let reviewsData = null;
let productsMap = {};

// Fetch reviews data from backend
async function fetchReviewsData() {
    try {
        const response = await fetch('./reviews-analyzed.json');
        if (!response.ok) {
            throw new Error('Failed to fetch reviews data');
        }
        const data = await response.json();
        reviewsData = data;

        // Create a map of products for quick lookup
        productsMap = {};
        data.products.forEach(product => {
            productsMap[product.id] = product;
        });

        return data;
    } catch (error) {
        console.error('Error fetching reviews:', error);
        return null;
    }
}

// Generate star rating HTML
function generateStars(rating) {
    let stars = '';
    for (let i = 1; i <= 5; i++) {
        if (i <= rating) {
            stars += '★';
        } else {
            stars += '<span class="empty">★</span>';
        }
    }
    return stars;
}

// Format date
function formatDate(dateStr) {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

// Get product name by ID or use productTitle directly
function getProductName(productId, productTitle) {
    if (productTitle) return productTitle;
    const product = productsMap[productId];
    return product ? product.title : 'Unknown Product';
}

// Create review card HTML with enhanced features
function createReviewCard(review) {
    const isNegative = review.sentiment.label === 'negative';
    const isUrgent = review.sentiment.isUrgent;
    const negativeClass = isNegative ? ' negative-highlight' : '';
    const urgentClass = isUrgent ? ' urgent-highlight' : '';

    // Urgent badge
    const urgentBadge = isUrgent ? `
        <span class="urgent-badge">
            <span class="urgent-icon">🚨</span>
            Urgent
        </span>
    ` : '';

    // Warning badge for negative reviews
    const warningBadge = isNegative && !isUrgent ? `
        <span class="warning-badge">
            <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M12 9V13M12 17H12.01M5.07183 19H18.9282C20.4678 19 21.4301 17.3333 20.6603 16L13.7321 4C12.9623 2.66667 11.0377 2.66667 10.2679 4L3.33975 16C2.56995 17.3333 3.53223 19 5.07183 19Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            Needs Attention
        </span>
    ` : '';

    // Sentiment indicator color
    let sentimentClass = review.sentiment.label;
    let sentimentScore = review.sentiment.score;
    let sentimentScoreDisplay = sentimentScore >= 0 ? `+${sentimentScore.toFixed(2)}` : sentimentScore.toFixed(2);

    // Keywords display
    const allKeywords = [...(review.sentiment.positiveWords || []), ...(review.sentiment.negativeWords || [])];
    const keywordsHtml = allKeywords.length > 0 ? `
        <div class="review-keywords">
            ${review.sentiment.positiveWords.map(word => `<span class="keyword positive">${word}</span>`).join('')}
            ${review.sentiment.negativeWords.map(word => `<span class="keyword negative">${word}</span>`).join('')}
        </div>
    ` : '';

    // Product name
    const productName = getProductName(review.productId, review.productTitle);

    return `
        <div class="review-card${negativeClass}${urgentClass}" data-urgent="${isUrgent}" data-sentiment="${review.sentiment.label}">
            <div class="review-product-name">${productName}</div>
            <div class="review-card-header">
                <div class="review-rating">
                    <span class="review-stars">${generateStars(review.rating)}</span>
                    <span class="rating-number">${review.rating}.0</span>
                    ${urgentBadge}
                    ${warningBadge}
                </div>
                <div class="sentiment-info">
                    <span class="sentiment-badge ${sentimentClass}">${review.sentiment.label}</span>
                    <span class="sentiment-score ${sentimentClass}">${sentimentScoreDisplay}</span>
                </div>
            </div>
            ${review.title ? `<h4 class="review-title">${review.title}</h4>` : ''}
            <p class="review-text">"${review.body}"</p>
            ${keywordsHtml}
            <div class="review-meta">
                <span class="review-author">${review.author}</span>
                <span class="review-date">${formatDate(review.createdAt)}</span>
            </div>
        </div>
    `;
}

// Current filter and sort state
let currentFilter = 'all';
let currentSort = 'date-desc';

// Sort reviews with urgent first option
function sortReviews(reviews, sortType) {
    const sorted = [...reviews];

    // Always put urgent reviews first
    sorted.sort((a, b) => {
        // Urgent reviews come first
        if (a.sentiment.isUrgent && !b.sentiment.isUrgent) return -1;
        if (!a.sentiment.isUrgent && b.sentiment.isUrgent) return 1;

        // Then apply the selected sort
        switch (sortType) {
            case 'date-desc':
                return new Date(b.createdAt) - new Date(a.createdAt);
            case 'date-asc':
                return new Date(a.createdAt) - new Date(b.createdAt);
            case 'rating-desc':
                return b.rating - a.rating;
            case 'rating-asc':
                return a.rating - b.rating;
            default:
                return 0;
        }
    });

    return sorted;
}

// Apply filter and sort, then display
function applyFilterAndSort() {
    if (!reviewsData) return;

    const allReviews = reviewsData.reviews;

    // Filter reviews
    let reviews;
    switch (currentFilter) {
        case 'positive':
            reviews = allReviews.filter(r => r.sentiment.label === 'positive');
            break;
        case 'negative':
            reviews = allReviews.filter(r => r.sentiment.label === 'negative');
            break;
        case 'urgent':
            reviews = allReviews.filter(r => r.sentiment.isUrgent);
            break;
        default:
            reviews = allReviews;
    }

    // Sort reviews (urgent always first)
    reviews = sortReviews(reviews, currentSort);

    // Display reviews
    if (reviews.length === 0) {
        const isFilteredEmpty = currentFilter !== 'all';
        reviewsGrid.innerHTML = `
            <div class="no-reviews">
                ${isFilteredEmpty
                    ? `<p>No ${currentFilter} reviews found.</p>`
                    : `<p>No reviews found.</p>
                       <p class="no-reviews-hint">Make sure Judge.me has reviews imported for your store.</p>`
                }
            </div>
        `;
    } else {
        reviewsGrid.innerHTML = reviews.map(createReviewCard).join('');
    }
}

// Filter reviews
function filterReviews(filter) {
    currentFilter = filter;

    // Update active button
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.classList.remove('active');
        if (btn.dataset.filter === filter) {
            btn.classList.add('active');
        }
    });

    applyFilterAndSort();
}

// Sort button handler
function handleSort(sortType) {
    currentSort = sortType;

    // Update active button
    document.querySelectorAll('.sort-btn').forEach(btn => {
        btn.classList.remove('active');
        if (btn.dataset.sort === sortType) {
            btn.classList.add('active');
        }
    });

    applyFilterAndSort();
}

// Initialize filter and sort buttons
function initControls() {
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            filterReviews(btn.dataset.filter);
        });
    });

    document.querySelectorAll('.sort-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            handleSort(btn.dataset.sort);
        });
    });
}

// Display reviews
function displayReviews(url) {
    if (!reviewsData) return;

    // Update store URL display
    document.querySelector('.store-url-display').textContent = url;

    const allReviews = reviewsData.reviews;

    // Calculate summary stats
    const totalReviews = allReviews.length;
    const avgRating = (allReviews.reduce((sum, r) => sum + r.rating, 0) / totalReviews).toFixed(1);
    const positiveCount = allReviews.filter(r => r.sentiment.label === 'positive').length;
    const negativeCount = allReviews.filter(r => r.sentiment.label === 'negative').length;
    const urgentCount = allReviews.filter(r => r.sentiment.isUrgent).length;

    // Update summary
    document.getElementById('total-reviews').textContent = totalReviews;
    document.getElementById('avg-rating').textContent = avgRating;
    document.getElementById('positive-count').textContent = positiveCount;
    document.getElementById('negative-count').textContent = negativeCount;
    document.getElementById('urgent-count').textContent = urgentCount;

    // Update filter counts
    document.getElementById('count-all').textContent = totalReviews;
    document.getElementById('count-positive').textContent = positiveCount;
    document.getElementById('count-negative').textContent = negativeCount;
    document.getElementById('count-urgent').textContent = urgentCount;

    // Reset filter and sort to defaults
    currentFilter = 'all';
    currentSort = 'date-desc';

    // Reset filter buttons
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.classList.remove('active');
        if (btn.dataset.filter === 'all') {
            btn.classList.add('active');
        }
    });

    // Reset sort buttons
    document.querySelectorAll('.sort-btn').forEach(btn => {
        btn.classList.remove('active');
        if (btn.dataset.sort === 'date-desc') {
            btn.classList.add('active');
        }
    });

    // Generate review cards (sorted with urgent first)
    const sortedReviews = sortReviews(allReviews, currentSort);
    reviewsGrid.innerHTML = sortedReviews.map(createReviewCard).join('');

    // Initialize filter and sort buttons
    initControls();

    // Show reviews section
    reviewsSection.classList.remove('hidden');

    // Scroll to reviews
    reviewsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// Normalize URL
function normalizeUrl(url) {
    let normalized = url.trim();
    if (!normalized.startsWith('http://') && !normalized.startsWith('https://')) {
        normalized = 'https://' + normalized;
    }
    return normalized;
}

// Handle analyze button click
analyzeBtn.addEventListener('click', async () => {
    const url = shopifyUrlInput.value.trim();

    if (!url) {
        shopifyUrlInput.style.borderColor = '#EF4444';
        shopifyUrlInput.placeholder = 'Please enter a Shopify store URL';
        setTimeout(() => {
            shopifyUrlInput.style.borderColor = '';
            shopifyUrlInput.placeholder = 'Enter your Shopify store URL (e.g., mystore.myshopify.com)';
        }, 2000);
        return;
    }

    // Show loading state
    const originalContent = analyzeBtn.innerHTML;
    analyzeBtn.innerHTML = `
        <svg class="btn-icon spinning" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M12 2V6M12 18V22M6 12H2M22 12H18M19.07 4.93L16.24 7.76M7.76 16.24L4.93 19.07M19.07 19.07L16.24 16.24M7.76 7.76L4.93 4.93" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
        </svg>
        Analyzing...
    `;
    analyzeBtn.disabled = true;

    // Fetch real data
    const data = await fetchReviewsData();

    if (data) {
        const normalizedUrl = normalizeUrl(url);

        // Show success state briefly
        analyzeBtn.innerHTML = `
            <svg class="btn-icon" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M9 12L11 14L15 10M21 12C21 16.9706 16.9706 21 12 21C7.02944 21 3 16.9706 3 12C3 7.02944 7.02944 3 12 3C16.9706 3 21 7.02944 21 12Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            Found ${data.reviews.length} Reviews!
        `;

        setTimeout(() => {
            analyzeBtn.innerHTML = originalContent;
            analyzeBtn.disabled = false;
            displayReviews(normalizedUrl);
        }, 1000);
    } else {
        // Show error state
        analyzeBtn.innerHTML = `
            <svg class="btn-icon" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M12 9V13M12 17H12.01M5.07183 19H18.9282C20.4678 19 21.4301 17.3333 20.6603 16L13.7321 4C12.9623 2.66667 11.0377 2.66667 10.2679 4L3.33975 16C2.56995 17.3333 3.53223 19 5.07183 19Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            Failed to load data
        `;

        setTimeout(() => {
            analyzeBtn.innerHTML = originalContent;
            analyzeBtn.disabled = false;
        }, 2000);
    }
});

// Handle Enter key in input
shopifyUrlInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        analyzeBtn.click();
    }
});

// Clear error state on input
shopifyUrlInput.addEventListener('input', () => {
    shopifyUrlInput.style.borderColor = '';
});

// Mobile Menu Toggle
const mobileMenuBtn = document.querySelector('.mobile-menu-btn');
const navLinks = document.querySelector('.nav-links');
const navActions = document.querySelector('.nav-actions');

let mobileMenuOpen = false;

mobileMenuBtn.addEventListener('click', () => {
    mobileMenuOpen = !mobileMenuOpen;

    if (mobileMenuOpen) {
        navLinks.style.display = 'flex';
        navLinks.style.flexDirection = 'column';
        navLinks.style.position = 'absolute';
        navLinks.style.top = '100%';
        navLinks.style.left = '0';
        navLinks.style.right = '0';
        navLinks.style.background = 'white';
        navLinks.style.padding = '1rem 2rem';
        navLinks.style.borderBottom = '1px solid var(--border)';
        navLinks.style.gap = '1rem';

        navActions.style.display = 'flex';
        navActions.style.position = 'absolute';
        navActions.style.top = 'calc(100% + ' + navLinks.offsetHeight + 'px)';
        navActions.style.left = '0';
        navActions.style.right = '0';
        navActions.style.background = 'white';
        navActions.style.padding = '1rem 2rem';
        navActions.style.borderBottom = '1px solid var(--border)';

        // Animate hamburger to X
        mobileMenuBtn.children[0].style.transform = 'rotate(45deg) translate(5px, 5px)';
        mobileMenuBtn.children[1].style.opacity = '0';
        mobileMenuBtn.children[2].style.transform = 'rotate(-45deg) translate(5px, -5px)';
    } else {
        navLinks.style.display = '';
        navLinks.style.flexDirection = '';
        navLinks.style.position = '';
        navLinks.style.top = '';
        navLinks.style.left = '';
        navLinks.style.right = '';
        navLinks.style.background = '';
        navLinks.style.padding = '';
        navLinks.style.borderBottom = '';
        navLinks.style.gap = '';

        navActions.style.display = '';
        navActions.style.position = '';
        navActions.style.top = '';
        navActions.style.left = '';
        navActions.style.right = '';
        navActions.style.background = '';
        navActions.style.padding = '';
        navActions.style.borderBottom = '';

        // Reset hamburger
        mobileMenuBtn.children[0].style.transform = '';
        mobileMenuBtn.children[1].style.opacity = '';
        mobileMenuBtn.children[2].style.transform = '';
    }
});

// Close mobile menu when clicking a link
navLinks.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', () => {
        if (window.innerWidth <= 768 && mobileMenuOpen) {
            mobileMenuBtn.click();
        }
    });
});

// Header scroll effect
const header = document.querySelector('.header');
let lastScroll = 0;

window.addEventListener('scroll', () => {
    const currentScroll = window.pageYOffset;

    if (currentScroll > 100) {
        header.style.boxShadow = '0 2px 10px rgba(0, 0, 0, 0.1)';
    } else {
        header.style.boxShadow = 'none';
    }

    lastScroll = currentScroll;
});

// Animate elements on scroll
const observerOptions = {
    threshold: 0.1,
    rootMargin: '0px 0px -50px 0px'
};

const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            entry.target.style.opacity = '1';
            entry.target.style.transform = 'translateY(0)';
        }
    });
}, observerOptions);

// Observe feature cards
document.querySelectorAll('.feature-card').forEach((card, index) => {
    card.style.opacity = '0';
    card.style.transform = 'translateY(20px)';
    card.style.transition = `opacity 0.5s ease ${index * 0.1}s, transform 0.5s ease ${index * 0.1}s`;
    observer.observe(card);
});

// Observe steps
document.querySelectorAll('.step').forEach((step, index) => {
    step.style.opacity = '0';
    step.style.transform = 'translateY(20px)';
    step.style.transition = `opacity 0.5s ease ${index * 0.2}s, transform 0.5s ease ${index * 0.2}s`;
    observer.observe(step);
});

// Animate stats on scroll
const statsSection = document.querySelector('.hero-stats');
const statNumbers = document.querySelectorAll('.stat-number');

const animateStats = () => {
    statNumbers.forEach(stat => {
        const text = stat.textContent;
        const hasPlus = text.includes('+');
        const hasPercent = text.includes('%');
        const hasM = text.includes('M');
        const hasK = text.includes('K');

        let numericValue;
        let suffix = '';

        if (hasM) {
            numericValue = parseFloat(text.replace('M', '').replace('+', ''));
            suffix = 'M+';
        } else if (hasK) {
            numericValue = parseFloat(text.replace('K', '').replace('+', ''));
            suffix = 'K+';
        } else if (hasPercent) {
            numericValue = parseFloat(text.replace('%', ''));
            suffix = '%';
        } else {
            numericValue = parseFloat(text.replace('+', ''));
            suffix = hasPlus ? '+' : '';
        }

        let current = 0;
        const increment = numericValue / 30;
        const decimals = numericValue % 1 !== 0 ? 1 : 0;

        const timer = setInterval(() => {
            current += increment;
            if (current >= numericValue) {
                stat.textContent = numericValue.toFixed(decimals) + suffix;
                clearInterval(timer);
            } else {
                stat.textContent = current.toFixed(decimals) + suffix;
            }
        }, 30);
    });
};

// Trigger stats animation when hero section is visible
const heroObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            animateStats();
            heroObserver.unobserve(entry.target);
        }
    });
}, { threshold: 0.5 });

heroObserver.observe(statsSection);

// Animate chart bars
const chartBars = document.querySelectorAll('.chart-bar');
chartBars.forEach((bar, index) => {
    const originalHeight = bar.style.height;
    bar.style.height = '0%';

    setTimeout(() => {
        bar.style.height = originalHeight;
    }, 500 + index * 100);
});

// Smooth scroll for anchor links
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function(e) {
        const href = this.getAttribute('href');
        if (href !== '#') {
            e.preventDefault();
            const target = document.querySelector(href);
            if (target) {
                target.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start'
                });
            }
        }
    });
});
