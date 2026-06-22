const fs = require('fs');
const path = require('path');

const POSTS_DIR = path.join(__dirname, 'blog', 'posts');
const TEMPLATES_DIR = path.join(__dirname, 'blog', 'templates');
const OUTPUT_DIR = path.join(__dirname, 'blog');

// Helper to escape HTML characters
function escapeHtml(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function getIsoDate(dateString) {
  const months = {
    'Januari': '01', 'Februari': '02', 'Maret': '03', 'April': '04', 'Mei': '05', 'Juni': '06',
    'Juli': '07', 'Agustus': '08', 'September': '09', 'Oktober': '10', 'November': '11', 'Desember': '12'
  };
  const parts = dateString.split(' ');
  if (parts.length === 3) {
    const d = parts[0].padStart(2, '0');
    const m = months[parts[1]] || '01';
    const y = parts[2];
    return `${y}-${m}-${d}`;
  }
  return new Date().toISOString().split('T')[0];
}

function buildBlog() {
  console.log('Starting blog compilation...');

  // 1. Read Templates
  const templateMateri = fs.readFileSync(path.join(TEMPLATES_DIR, 'template-materi.html'), 'utf-8');
  const templateKuis = fs.readFileSync(path.join(TEMPLATES_DIR, 'template-kuis.html'), 'utf-8');

  // 2. Read Posts
  const files = fs.readdirSync(POSTS_DIR).filter(file => file.endsWith('.json'));
  const posts = [];

  files.forEach(file => {
    const filePath = path.join(POSTS_DIR, file);
    const postData = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    posts.push(postData);
  });

  // Sort posts by date (newest first)
  posts.sort((a, b) => {
    const dateA = getIsoDate(a.date);
    const dateB = getIsoDate(b.date);
    if (dateA !== dateB) {
      return dateB.localeCompare(dateA);
    }
    return b.id.localeCompare(a.id);
  });

  const listCards = [];

  // 3. Compile individual post files
  posts.forEach(post => {
    let htmlContent = '';
    const filename = `${post.id}.html`;
    const outputPath = path.join(OUTPUT_DIR, filename);

    // Build cover image HTML
    const coverImageHtml = post.image 
      ? `<div class="cover-image-container" style="max-width: 640px; width: 100%; aspect-ratio: 16 / 9; margin: 0 auto 2rem; border-radius: var(--radius-md); overflow: hidden; box-shadow: var(--shadow-sm);"><img src="${post.image}" alt="${escapeHtml(post.title)}" width="800" height="450" loading="lazy" style="width: 100%; height: 100%; object-fit: cover;"></div>`
      : '';

    if (post.type === 'materi') {
      // Compile Materi
      let sectionsHtml = '';
      post.sections.forEach(sec => {
        const headingHtml = sec.title ? `<h2>${sec.title}</h2>` : '';
        sectionsHtml += `
        <section id="${sec.id}" class="blog-section">
            ${headingHtml}
            ${sec.content}
        </section>
        `;
      });

      let tocHtml = '';
      post.toc.forEach(item => {
        const depthClass = item.depth === 3 ? ' depth-3' : '';
        tocHtml += `<li class="toc-item${depthClass}" id="toc-${item.id}"><a href="#${item.id}">${item.title}</a></li>\n`;
      });

      const biblioHtml = post.bibliography 
        ? `<div class="box-definisi" style="background-color: var(--bg-alt); border-left-color: var(--text-muted);"><h4 style="margin-bottom: 5px; color: var(--text-main);">Daftar Pustaka</h4><p style="font-size: 0.9rem; color: var(--text-muted); margin: 0; font-style: italic;">${post.bibliography}</p></div>`
        : '';

      htmlContent = templateMateri
        .replace(/{{TITLE}}/g, post.title)
        .replace(/{{DATE}}/g, post.date)
        .replace(/{{AUTHOR}}/g, post.author)
        .replace(/{{CATEGORY}}/g, post.category)
        .replace(/{{DESCRIPTION}}/g, post.description)
        .replace(/{{COVER_IMAGE}}/g, coverImageHtml)
        .replace(/{{CONTENT}}/g, sectionsHtml)
        .replace(/{{TOC_HTML}}/g, tocHtml)
        .replace(/{{BIBLIOGRAPHY_HTML}}/g, biblioHtml)
        .replace(/{{SLUG}}/g, post.id)
        .replace(/{{DATE_ISO}}/g, getIsoDate(post.date))
        .replace(/{{IMAGE_URL}}/g, post.image || 'https://www.lbbimmanuel.com/assets/img/logo.png');

    } else if (post.type === 'kuis') {
      // Compile Kuis (LASO)
      let questionsHtml = '';
      post.questions.forEach((q, idx) => {
        const qIndex = idx + 1;
        let optionsHtml = '';
        const optLetters = ['a', 'b', 'c', 'd'];
        
        q.options.forEach((opt, oIdx) => {
          const letter = optLetters[oIdx];
          optionsHtml += `<div><input id="q${qIndex}${letter}" name="q${qIndex}" type="radio" value="${letter}" /><label for="q${qIndex}${letter}">${opt}</label></div>\n`;
        });

        questionsHtml += `
        <div class="question-container" id="q-container-${qIndex}">
            <p>${qIndex}. ${q.question}</p>
            <div class="options">
                ${optionsHtml}
            </div>
        </div>
        `;
      });

      const answersArrayStr = JSON.stringify(post.questions.map(q => q.answer));

      htmlContent = templateKuis
        .replace(/{{TITLE}}/g, post.title)
        .replace(/{{DATE}}/g, post.date)
        .replace(/{{AUTHOR}}/g, post.author)
        .replace(/{{CATEGORY}}/g, post.category)
        .replace(/{{DESCRIPTION}}/g, post.description)
        .replace(/{{COVER_IMAGE}}/g, coverImageHtml)
        .replace(/{{QUESTIONS_HTML}}/g, questionsHtml)
        .replace(/{{ANSWERS_ARRAY}}/g, answersArrayStr)
        .replace(/{{TOTAL_QUESTIONS}}/g, post.questions.length)
        .replace(/{{SLUG}}/g, post.id)
        .replace(/{{DATE_ISO}}/g, getIsoDate(post.date))
        .replace(/{{IMAGE_URL}}/g, post.image || 'https://www.lbbimmanuel.com/assets/img/logo.png');
    }

    // Write computed HTML to output directory
    fs.writeFileSync(outputPath, htmlContent, 'utf-8');
    console.log(`Generated page: blog/${filename}`);

    // Build index list card HTML
    const isKuis = post.type === 'kuis';
    const tagLabel = isKuis ? 'LATIHAN SOAL (LASO)' : 'MATERI';
    const tagClass = isKuis ? 'var(--cta-light)' : 'var(--primary-light)';
    const tagColor = isKuis ? 'var(--cta)' : 'var(--primary)';
    const iconColor = isKuis ? 'var(--cta)' : 'var(--primary)';
    const borderAccent = isKuis ? 'border-color: rgba(249, 115, 22, 0.15);' : '';
    const ctaLabel = isKuis ? 'Kerjakan Kuis' : 'Baca Selengkapnya';

    const cardHtml = `
            <!-- Article Card: ${escapeHtml(post.title)} -->
            <div class="card" onclick="window.location.href='${filename}'" style="display: flex; flex-direction: column; ${borderAccent}">
                <div style="background-color: ${isKuis ? 'var(--cta-light)' : 'var(--primary-light)'}; height: 160px; display: flex; align-items: center; justify-content: center; border-radius: var(--radius-sm); margin-bottom: 1.5rem; color: ${isKuis ? 'var(--cta)' : 'var(--primary)'}; font-size: 3rem; overflow: hidden;">
                    ${post.image ? `<img src="${post.image.includes('picsum.photos') ? post.image.replace('/800/450', '/400/225') : post.image}" alt="${escapeHtml(post.title)}" style="width: 100%; height: 100%; object-fit: cover;" loading="lazy">` : `<i class="fa-solid ${post.icon}"></i>`}
                </div>
                <div style="display: flex; gap: 8px; margin-bottom: 8px;">
                    <span style="font-size: 0.75rem; font-weight: 700; background-color: ${tagClass}; color: ${tagColor}; padding: 4px 10px; border-radius: 99px;">${tagLabel}</span>
                    <span style="font-size: 0.75rem; font-weight: 700; background-color: var(--bg-alt); color: var(--text-muted); padding: 4px 10px; border-radius: 99px;">${escapeHtml(post.category)}</span>
                </div>
                <h3 style="font-size: 1.25rem; margin-bottom: 10px; color: var(--text-main);">${escapeHtml(post.title)}</h3>
                <p style="font-size: 0.9rem; color: var(--text-muted); line-height: 1.5; margin-bottom: 1.5rem; flex-grow: 1;">${escapeHtml(post.description)}</p>
                <div style="display: flex; justify-content: space-between; align-items: center; border-top: 1px solid var(--border); padding-top: 1rem; margin-top: auto;">
                    <span style="font-size: 0.8rem; color: var(--text-muted);"><i class="${isKuis ? 'fa-solid fa-list-ol' : 'fa-regular fa-clock'}"></i> ${escapeHtml(post.readTime)}</span>
                    <span style="font-weight: 700; font-size: 0.85rem; color: ${isKuis ? 'var(--cta)' : 'var(--primary)'};">${ctaLabel} <i class="fa-solid fa-chevron-right"></i></span>
                </div>
            </div>
    `;
    listCards.push(cardHtml);
  });

  // 3b. Compile Featured and Trending posts for Hero section
  const featuredPosts = posts.filter(p => p.featured === true || p.featured === 'true');
  const trendingPosts = posts.filter(p => p.trending === true || p.trending === 'true');

  // Fallbacks if no flags are set
  const finalFeatured = featuredPosts.length > 0 ? featuredPosts : posts.slice(0, 3);
  const finalTrending = trendingPosts.length > 0 ? trendingPosts : posts.slice(0, 4);

  // Generate Featured Slides HTML
  let slidesHtml = '';
  let dotsHtml = '';
  finalFeatured.forEach((post, idx) => {
    const filename = `${post.id}.html`;
    const activeClass = idx === 0 ? ' active' : '';
    const activeDotBg = idx === 0 ? 'var(--primary)' : 'var(--border)';
    const activeDotTransform = idx === 0 ? 'scale(1.2)' : 'scale(1)';

    slidesHtml += `
            <div class="featured-slide${activeClass}" style="cursor: pointer;" onclick="window.location.href='${filename}'">
                <div class="featured-img-wrapper" style="width: 100%; aspect-ratio: 16 / 9; overflow: hidden; border-radius: var(--radius-md); margin-bottom: 1.25rem; box-shadow: var(--shadow-sm);">
                    <img src="${post.image}" alt="${escapeHtml(post.title)}" width="800" height="450" style="width: 100%; height: 100%; object-fit: cover; transition: transform 0.3s ease;"${idx === 0 ? ' fetchpriority="high"' : ' loading="lazy"'}>
                </div>
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.75rem;">
                    <span style="font-size: 0.8rem; font-weight: 700; color: var(--cta); text-transform: uppercase; letter-spacing: 0.5px;">${escapeHtml(post.category)}</span>
                    <span style="font-size: 0.8rem; color: var(--text-muted);"><i class="fa-regular fa-comment-dots" style="color: var(--primary);"></i> <span class="disqus-comment-count" data-disqus-identifier="${post.id}">0</span></span>
                </div>
                <h3 style="font-size: 1.5rem; line-height: 1.4; color: var(--text-main); margin-bottom: 0.5rem; font-family: 'Outfit', sans-serif; transition: color 0.2s;">${escapeHtml(post.title)}</h3>
                <div style="font-size: 0.85rem; color: var(--text-muted);">
                    By ${escapeHtml(post.author)} <span style="margin: 0 5px;">•</span> ${escapeHtml(post.date)}
                </div>
            </div>
    `;

    dotsHtml += `<span class="slider-dot" onclick="changeSlide(${idx})" style="display: inline-block; width: 10px; height: 10px; border-radius: 50%; background: ${activeDotBg}; transform: ${activeDotTransform}; margin-right: 6px;"></span>`;
  });

  // Generate Trending Items HTML
  let trendingListHtml = '';
  finalTrending.forEach(post => {
    const filename = `${post.id}.html`;
    trendingListHtml += `
            <div class="trending-item" style="display: flex; gap: 1rem; margin-bottom: 1.5rem; align-items: flex-start; cursor: pointer;" onclick="window.location.href='${filename}'">
                <div style="width: 100px; height: 75px; flex-shrink: 0; border-radius: var(--radius-sm); overflow: hidden; box-shadow: var(--shadow-sm);">
                    <img src="${post.image.includes('picsum.photos') ? post.image.replace('/800/450', '/150/110') : post.image}" alt="${escapeHtml(post.title)}" style="width: 100%; height: 100%; object-fit: cover;" loading="lazy">
                </div>
                <div style="flex-grow: 1; min-width: 0;">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
                        <span style="font-size: 0.75rem; font-weight: 700; color: var(--success); text-transform: uppercase; letter-spacing: 0.5px;">${escapeHtml(post.category)}</span>
                        <span style="font-size: 0.75rem; color: var(--success); display: flex; align-items: center; gap: 4px;"><i class="fa-regular fa-comment-dots"></i> <span class="disqus-comment-count" data-disqus-identifier="${post.id}">0</span></span>
                    </div>
                    <h4 style="font-size: 0.95rem; font-weight: 600; line-height: 1.4; color: var(--text-main); margin: 0 0 4px 0; font-family: 'Outfit', sans-serif; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; transition: color 0.2s;">${escapeHtml(post.title)}</h4>
                    <div style="font-size: 0.75rem; color: var(--text-muted);">
                        By ${escapeHtml(post.author)} <span style="margin: 0 3px;">•</span> ${escapeHtml(post.date)}
                    </div>
                </div>
            </div>
    `;
  });

  const heroSectionHtml = `
        <!-- Custom hover & active styles for Hero Slider and Trending items -->
        <style>
            .trending-item:hover h4 {
                color: var(--primary) !important;
            }
            
            /* Stacking slides in CSS Grid for smooth cross-fade */
            .featured-slides-container {
                display: grid;
                grid-template-columns: 1fr;
                grid-template-rows: 1fr;
                position: relative;
                width: 100%;
            }
            .featured-slide {
                grid-column: 1;
                grid-row: 1;
                opacity: 0;
                visibility: hidden;
                transition: opacity 0.5s cubic-bezier(0.4, 0, 0.2, 1), transform 0.5s cubic-bezier(0.4, 0, 0.2, 1), visibility 0.5s ease;
                transform: scale(0.98);
            }
            .featured-slide.active {
                opacity: 1;
                visibility: visible;
                transform: scale(1);
            }
            .featured-slide:hover h3 {
                color: var(--primary) !important;
            }
            .featured-slide:hover img {
                transform: scale(1.03);
            }
            .slider-dot {
                cursor: pointer;
                transition: all 0.3s ease;
            }
            
            /* Premium slider arrows */
            .slider-arrow {
                position: absolute;
                top: 35%; /* Center of the dynamic image */
                transform: translateY(-50%);
                width: 40px;
                height: 40px;
                border-radius: 50%;
                background: rgba(255, 255, 255, 0.95);
                border: 1px solid var(--border);
                color: var(--text-main);
                display: flex;
                align-items: center;
                justify-content: center;
                cursor: pointer;
                z-index: 10;
                transition: var(--transition);
                box-shadow: var(--shadow-sm);
            }
            .slider-arrow:hover {
                background: var(--primary);
                color: #ffffff;
                border-color: var(--primary);
                box-shadow: var(--shadow-md);
                transform: translateY(-50%) scale(1.05);
            }
            .slider-arrow:active {
                transform: translateY(-50%) scale(0.95);
            }
            .prev-arrow {
                left: -20px;
            }
            .next-arrow {
                right: -20px;
            }
            
            @media (max-width: 768px) {
                .hero-blog-grid {
                    grid-template-columns: 1fr !important;
                    gap: 1.5rem !important;
                }
                .slider-arrow {
                    top: 25%; /* Center of the dynamic image on mobile */
                }
                .prev-arrow {
                    left: 10px;
                }
                .next-arrow {
                    right: 10px;
                }
            }
        </style>

        <div class="hero-blog-grid" style="display: grid; grid-template-columns: 1.4fr 1.2fr; gap: 2.5rem; margin-bottom: 2rem;">
            <!-- Left Column: Featured Post Slider -->
            <div style="display: flex; flex-direction: column;">
                <div style="font-size: 0.8rem; font-weight: 800; color: var(--primary); text-transform: uppercase; letter-spacing: 1px; margin-bottom: 1.25rem;">
                    <span style="color: var(--border-hover); font-weight: 300; margin-right: 2px;">/</span> FEATURED POST <span style="color: var(--border-hover); font-weight: 300; margin-left: 2px;">/</span>
                </div>
                <div style="position: relative;">
                    <!-- Slider Container -->
                    <div class="featured-slides-container">
                        ${slidesHtml}
                    </div>

                    <!-- Navigation Arrows -->
                    <button class="slider-arrow prev-arrow" aria-label="Previous Slide" onclick="event.stopPropagation(); changeSlide(currentSlide - 1)">
                        <i class="fa-solid fa-chevron-left"></i>
                    </button>
                    <button class="slider-arrow next-arrow" aria-label="Next Slide" onclick="event.stopPropagation(); changeSlide(currentSlide + 1)">
                        <i class="fa-solid fa-chevron-right"></i>
                    </button>

                    <!-- Navigation Dots -->
                    <div class="slider-dots" style="display: flex; gap: 2px; margin-top: 1.25rem;">
                        ${dotsHtml}
                    </div>
                </div>
            </div>

            <!-- Right Column: Trending Posts List -->
            <div style="display: flex; flex-direction: column;">
                <div style="font-size: 0.8rem; font-weight: 800; color: var(--primary); text-transform: uppercase; letter-spacing: 1px; margin-bottom: 1.25rem;">
                    <span style="color: var(--border-hover); font-weight: 300; margin-right: 2px;">/</span> TRENDING <span style="color: var(--border-hover); font-weight: 300; margin-left: 2px;">/</span>
                </div>
                <div style="display: flex; flex-direction: column;">
                    ${trendingListHtml}
                </div>
            </div>
        </div>

        <script>
            // Make currentSlide globally accessible for arrow clicks
            let currentSlide = 0;

            document.addEventListener('DOMContentLoaded', () => {
                const slides = document.querySelectorAll('.featured-slide');
                const dots = document.querySelectorAll('.slider-dot');
                
                if (slides.length <= 1) {
                    // Hide arrows if only one slide
                    const arrows = document.querySelectorAll('.slider-arrow');
                    arrows.forEach(arr => arr.style.display = 'none');
                    return;
                }
                
                function showSlide(index) {
                    // Wrap index around correctly
                    if (index < 0) {
                        index = slides.length - 1;
                    } else if (index >= slides.length) {
                        index = 0;
                    }
                    
                    slides.forEach((slide, i) => {
                        slide.classList.toggle('active', i === index);
                    });
                    dots.forEach((dot, i) => {
                        dot.style.background = i === index ? 'var(--primary)' : 'var(--border)';
                        dot.style.transform = i === index ? 'scale(1.2)' : 'scale(1)';
                    });
                    currentSlide = index;
                }
                
                // Auto slide every 5 seconds
                let slideInterval = setInterval(() => {
                    showSlide(currentSlide + 1);
                }, 5000);
                
                // Reset interval on user interaction
                window.changeSlide = function(index) {
                    clearInterval(slideInterval);
                    showSlide(index);
                    slideInterval = setInterval(() => {
                        showSlide(currentSlide + 1);
                    }, 5000);
                };
            });
        </script>
  `;

  // 4. Update blog/index.html with metadata database
  const postsMetadata = posts
    .filter(post => {
      const cat = (post.category || '').toUpperCase();
      // Exclude OSN materials
      return !cat.includes('OSN') && (cat.includes('SD') || cat.includes('SMP') || cat.includes('SMA'));
    })
    .map(post => ({
      id: post.id,
      title: post.title,
      category: post.category,
      readTime: post.readTime,
      kelas: post.kelas || '',
      bab: post.bab || '',
      topic: post.topic || 'Lain-lain',
      jenis: post.jenis || 'Materi'
    }));

  const indexPath = path.join(OUTPUT_DIR, 'index.html');
  let indexHtml = fs.readFileSync(indexPath, 'utf-8');

  // Insert SEO Crawler discovery links fallback
  const seoStartMarker = '<!-- SEO_LINKS_START -->';
  const seoEndMarker = '<!-- SEO_LINKS_END -->';
  const seoStartIdx = indexHtml.indexOf(seoStartMarker);
  const seoEndIdx = indexHtml.indexOf(seoEndMarker);

  if (seoStartIdx !== -1 && seoEndIdx !== -1) {
    const beforeSeo = indexHtml.substring(0, seoStartIdx + seoStartMarker.length);
    const afterSeo = indexHtml.substring(seoEndIdx);
    
    let seoLinksContent = '\n        <noscript>\n            <div class="seo-links-archive" style="display: none;">\n';
    postsMetadata.forEach(post => {
      seoLinksContent += `                <a href="${post.id}.html">${escapeHtml(post.title)}</a>\n`;
    });
    seoLinksContent += '            </div>\n        </noscript>\n        ';
    
    indexHtml = beforeSeo + seoLinksContent + afterSeo;
    console.log('Successfully prepared SEO links sitemap in memory.');
  } else {
    console.warn('Warning: Could not find SEO_LINKS markers in blog/index.html');
  }

  const databaseStartMarker = '<!-- DATABASE_SECTION_START -->';
  const databaseEndMarker = '<!-- DATABASE_SECTION_END -->';
  const dbStartIdx = indexHtml.indexOf(databaseStartMarker);
  const dbEndIdx = indexHtml.indexOf(databaseEndMarker);

  if (dbStartIdx !== -1 && dbEndIdx !== -1) {
    const beforeDb = indexHtml.substring(0, dbStartIdx + databaseStartMarker.length);
    const afterDb = indexHtml.substring(dbEndIdx);
    const dbContent = `\n<script>\nconst ALL_POSTS = ${JSON.stringify(postsMetadata, null, 2)};\n</script>\n`;
    const updatedHtml = beforeDb + dbContent + afterDb;
    fs.writeFileSync(indexPath, updatedHtml, 'utf-8');
    console.log('Successfully updated posts database and SEO links in blog/index.html!');
  } else {
    console.warn('Warning: Could not find DATABASE_SECTION markers in blog/index.html (will be added when index.html is rewritten).');
  }

  console.log('Blog compilation finished successfully!');
}

buildBlog();
