const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const POSTS_DIR = path.join(__dirname, 'blog', 'posts');

// Helper to decode XML/HTML entities
function decodeXml(str) {
  if (!str) return '';
  str = str.trim();
  if (str.startsWith('<![CDATA[')) {
    str = str.substring(9);
    if (str.endsWith(']]>')) {
      str = str.substring(0, str.length - 3);
    }
    return str;
  }
  return str
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');
}

// Slugify string for filenames and URLs
function slugify(text) {
  return text
    .toString()
    .toLowerCase()
    .replace(/\s+/g, '-')           // Replace spaces with -
    .replace(/[^\w\-]+/g, '')       // Remove all non-word chars
    .replace(/\-\-+/g, '-')         // Replace multiple - with single -
    .replace(/^-+/, '')             // Trim - from start
    .replace(/-+$/, '');            // Trim - from end
}

// Convert ISO date (e.g. 2026-06-20T10:30:00.000-07:00) to Indonesian format (e.g., "20 Juni 2026")
function convertToIndonesianDate(dateStr) {
  try {
    if (!dateStr || dateStr.length < 10) return '20 Juni 2026';
    const parts = dateStr.substring(0, 10).split('-');
    if (parts.length !== 3) return '20 Juni 2026';
    
    const year = parseInt(parts[0], 10);
    const monthIndex = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    
    const monthNames = [
      'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
      'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
    ];
    const month = monthNames[monthIndex];
    return `${day} ${month} ${year}`;
  } catch (err) {
    return '20 Juni 2026';
  }
}

// Extract content of a tag <tag>content</tag>
function extractTagContent(entryStr, tagName) {
  const regex = new RegExp(`<${tagName}(?:\\s+[^>]*)*>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const match = entryStr.match(regex);
  return match ? match[1] : '';
}

// Strip HTML tags and normalize spacing to create a short description snippet
function extractDescription(html) {
  if (!html) return '';
  const text = html
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  
  if (text.length <= 160) return text;
  return text.substring(0, 157) + '...';
}

// Scale up Blogger/Google image URL to high resolution
function scaleImageToHighRes(url) {
  if (!url) return '';
  // Replace Blogger/Google user content size path segments like /w400-h225/, /s320/, /s72-c/
  // with /s1600/ for high-resolution
  return url
    .replace(/\/w\d+-h\d+(?:-[a-z])?\//i, '/s1600/')
    .replace(/\/s\d+(?:-[a-z])?\//i, '/s1600/');
}

// Scans and scales up all images in HTML body to high resolution
function scaleAllHtmlImagesToHighRes(html) {
  if (!html) return '';
  return html.replace(/(<img[^>]+src=['"])([^'"]+)(['"])/gi, (match, before, src, after) => {
    if (src.includes('googleusercontent.com') || src.includes('blogspot.com') || src.includes('bp.blogspot.com')) {
      return before + scaleImageToHighRes(src) + after;
    }
    return match;
  });
}

// Strips any embedded <style>...</style> blocks from the HTML body content
function stripStyleTags(html) {
  if (!html) return '';
  return html.replace(/<style[^>]*>([\s\S]*?)<\/style>/gi, '');
}

// Wrap tables in <div class="table-wrapper"> for responsive horizontal scrolling
function wrapTablesInResponsiveDiv(html) {
  if (!html) return '';
  return html.replace(/<table([^>]*)>([\s\S]*?)<\/table>/gi, (match, attrs, content) => {
    return `<div class="table-wrapper"><table${attrs}>${content}</table></div>`;
  });
}

// Extract the first image src in the post content
function extractFirstImage(html) {
  if (!html) return '';
  const imgRegex = /<img[^>]+src=['"]([^'"]+)['"]/i;
  const match = html.match(imgRegex);
  return match ? match[1] : '';
}

// Set premium icon based on category mapping
function getDefaultIcon(category) {
  const cat = (category || '').toLowerCase();
  if (cat.includes('matematika')) return 'fa-square-root-variable';
  if (cat.includes('sains') || cat.includes('ipa') || cat.includes('fisika') || cat.includes('kimia') || cat.includes('biologi')) return 'fa-flask';
  if (cat.includes('ekologi') || cat.includes('lingkungan')) return 'fa-leaf';
  if (cat.includes('ips') || cat.includes('sejarah') || cat.includes('geografi') || cat.includes('sosial')) return 'fa-globe';
  return 'fa-newspaper';
}

// Calculate reading time based on word count
function calculateReadTime(html) {
  const text = html.replace(/<[^>]*>/g, ' ').trim();
  const wordCount = text.split(/\s+/).length;
  const minutes = Math.max(1, Math.ceil(wordCount / 200));
  return `${minutes} Menit Membaca`;
}

// Remove first image from the HTML body if it matches the coverImage URL
function removeFirstImage(html, imageUrl) {
  if (!imageUrl) return html;
  
  // Escape URL for regex
  const escapedUrl = imageUrl.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
  
  // 1. Try matching Blogger's default image wrapper (separator div) containing the image
  const separatorRegex = new RegExp(`<div[^>]*class=['"]separator['"][^>]*>[\\s\\S]*?<img[^>]+src=['"]${escapedUrl}['"][^>]*>[\\s\\S]*?<\\/div>`, 'i');
  if (separatorRegex.test(html)) {
    return html.replace(separatorRegex, '');
  }
  
  // 2. Try matching any anchor wrapper containing the image
  const anchorRegex = new RegExp(`<a[^>]*>[\\s\\S]*?<img[^>]+src=['"]${escapedUrl}['"][^>]*>[\\s\\S]*?<\\/a>`, 'i');
  if (anchorRegex.test(html)) {
    return html.replace(anchorRegex, '');
  }
  
  // 3. Try matching the image tag itself
  const imgRegex = new RegExp(`<img[^>]+src=['"]${escapedUrl}['"][^>]*>`, 'i');
  return html.replace(imgRegex, '');
}

// Rewrites H2 tags in a single balanced HTML block to have unique IDs and extracts them for TOC
function parseBodyToSections(html) {
  const sections = [];
  const toc = [];
  
  const h2Regex = /<h2([^>]*)>([\s\S]*?)<\/h2>/gi;
  let sectionIndex = 1;
  
  // We replace each H2 with an H2 containing an id attribute if it doesn't already have one
  const modifiedHtml = html.replace(h2Regex, (match, attrs, content) => {
    const titleText = decodeXml(content.replace(/<[^>]*>/g, '').trim()) || `Bagian ${sectionIndex}`;
    let id = '';
    
    const idMatch = attrs.match(/id=['"]([^'"]+)['"]/i);
    if (idMatch) {
      id = idMatch[1];
    } else {
      id = slugify(titleText) || `section-${sectionIndex++}`;
      attrs = ` id="${id}"` + attrs;
    }
    
    toc.push({
      id: id,
      title: titleText
    });
    
    return `<h2${attrs}>${content}</h2>`;
  });
  
  // Put everything in a single section with empty title (compiler skips rendering duplicate H2 header)
  sections.push({
    id: 'materi-lengkap',
    title: '',
    content: modifiedHtml
  });
  
  if (toc.length === 0) {
    toc.push({
      id: 'materi-lengkap',
      title: 'Materi Lengkap'
    });
  }
  
  return { sections, toc };
}

// Extract metadata attributes from <span class="data-toc" data-kelas="..." data-bab="..." data-judul="..." data-jenis="..."></span>
function extractDataToc(html, title, labels) {
  const meta = {
    kelas: '',
    bab: '',
    topic: '',
    jenis: ''
  };

  if (!html) return meta;

  // Regex to match the span tag (case insensitive) and its attributes
  const spanRegex = /<span\s+class=["']data-toc["']([^>]*?)>/i;
  const match = html.match(spanRegex);
  if (match) {
    const attrs = match[1];
    const kelasMatch = attrs.match(/data-kelas=["']([^"']*)["']/i);
    const babMatch = attrs.match(/data-bab=["']([^"']*)["']/i);
    const judulMatch = attrs.match(/data-judul=["']([^"']*)["']/i);
    const jenisMatch = attrs.match(/data-jenis=["']([^"']*)["']/i);

    if (kelasMatch) meta.kelas = kelasMatch[1].trim();
    if (babMatch) meta.bab = babMatch[1].trim();
    if (judulMatch) meta.topic = judulMatch[1].trim();
    if (jenisMatch) meta.jenis = jenisMatch[1].trim();
  }

  // Fallbacks
  // 1. Kelas fallback: try to find "Kelas X" or "Kls X" in title or labels
  if (!meta.kelas) {
    const titleKelasMatch = title.match(/(?:Kelas|Kls)\s*(\d+)/i);
    if (titleKelasMatch) {
      meta.kelas = titleKelasMatch[1];
    } else {
      for (const label of labels) {
        const labelKelasMatch = label.match(/(?:Kelas|Kls)\s*(\d+)/i);
        if (labelKelasMatch) {
          meta.kelas = labelKelasMatch[1];
          break;
        }
      }
    }
  }

  // 2. Bab fallback: if empty, try to match Bab number in title
  if (!meta.bab) {
    const babNumMatch = title.match(/Bab\s*(\d+)/i);
    if (babNumMatch) {
      meta.bab = babNumMatch[1];
    }
  }

  // 3. Topic fallback: if empty, default to title without metadata or "Lain-lain"
  if (!meta.topic) {
    const babTitleMatch = title.match(/Bab\s*\d+\s*([^,(-]+)/i);
    if (babTitleMatch) {
      meta.topic = babTitleMatch[1].trim();
    } else {
      meta.topic = 'Lain-lain';
    }
  }

  // 4. Jenis fallback: check title/labels for quiz terms
  if (!meta.jenis) {
    const titleLower = title.toLowerCase();
    const isQuiz = titleLower.includes('soal') || titleLower.includes('kuis') || titleLower.includes('latihan') || titleLower.includes('uji kompetensi');
    meta.jenis = isQuiz ? 'Latihan Soal' : 'Materi';
  }

  return meta;
}

function importBlogger() {
  console.log('=== Blogger Article Importer ===');
  
  // Resolve import file path
  let xmlPath = process.argv[2];
  if (!xmlPath) {
    // Auto-detect xml files in workspace root
    const rootFiles = fs.readdirSync(__dirname);
    const xmlFiles = rootFiles.filter(f => f.toLowerCase().endsWith('.xml'));
    if (xmlFiles.length === 1) {
      xmlPath = path.join(__dirname, xmlFiles[0]);
      console.log(`Auto-detected backup file: ${xmlFiles[0]}`);
    } else if (xmlFiles.length > 1) {
      console.log('Multiple XML files found in root directory. Please specify one:');
      xmlFiles.forEach(f => console.log(`  node import-blogger.js ${f}`));
      process.exit(1);
    } else {
      console.error('Error: No Blogger XML backup file specified or found in root directory.');
      console.log('Usage: node import-blogger.js <path-to-blogger-export.xml>');
      process.exit(1);
    }
  } else {
    xmlPath = path.resolve(xmlPath);
  }

  if (!fs.existsSync(xmlPath)) {
    console.error(`Error: File does not exist at path: ${xmlPath}`);
    process.exit(1);
  }

  console.log(`Reading backup file from ${xmlPath}...`);
  const xmlContent = fs.readFileSync(xmlPath, 'utf-8');

  // Split content by `<entry>` blocks
  const entryBlocks = xmlContent.split(/<entry[\s>]/i);
  // First element is the header/metadata, ignore it
  entryBlocks.shift();

  console.log(`Found ${entryBlocks.length} entries. Processing...`);

  // Ensure output directory exists
  if (!fs.existsSync(POSTS_DIR)) {
    fs.mkdirSync(POSTS_DIR, { recursive: true });
  }

  let importCount = 0;
  let skippedCount = 0;

  entryBlocks.forEach((entryStr, index) => {
    // Complete the tag context
    const fullEntryStr = '<entry ' + entryStr;

    // Check if this is a post
    const categoryTags = fullEntryStr.match(/<category[^>]+>/gi) || [];
    let isPost = false;
    let labels = [];

    // Extract Blogger specific namespace tags if present
    const bloggerType = decodeXml(extractTagContent(fullEntryStr, 'blogger:type')).toUpperCase();
    const bloggerStatus = decodeXml(extractTagContent(fullEntryStr, 'blogger:status')).toUpperCase();
    
    if (bloggerType === 'POST') {
      isPost = true;
    }

    categoryTags.forEach(tag => {
      const schemeMatch = tag.match(/scheme=['"]([^'"]+)['"]/i);
      const termMatch = tag.match(/term=['"]([^'"]+)['"]/i);
      if (termMatch) {
        const term = decodeXml(termMatch[1]);
        const scheme = schemeMatch ? schemeMatch[1] : '';
        if (scheme === 'http://schemas.google.com/g/2005#kind' && term === 'http://schemas.google.com/blogger/2008/kind#post') {
          isPost = true;
        } else if (!scheme.includes('#kind') && !term.includes('kind#') && term) {
          labels.push(term);
        }
      }
    });

    let isDraft = false;
    if (bloggerStatus) {
      isDraft = (bloggerStatus !== 'LIVE');
    } else {
      isDraft = /<app:draft[^>]*>\s*yes\s*<\/app:draft>/i.test(fullEntryStr) || /<draft[^>]*>\s*yes\s*<\/draft>/i.test(fullEntryStr);
    }

    if (!isPost || isDraft) {
      skippedCount++;
      return;
    }

    // Extract basic fields
    const rawTitle = extractTagContent(fullEntryStr, 'title');
    const title = decodeXml(rawTitle).replace(/<[^>]*>/g, '').trim() || 'Untitled Post';
    
    const rawContent = extractTagContent(fullEntryStr, 'content');
    const htmlBody = stripStyleTags(decodeXml(rawContent));

    const publishedDate = extractTagContent(fullEntryStr, 'published');
    const formattedDate = convertToIndonesianDate(publishedDate);

    const authorBlock = extractTagContent(fullEntryStr, 'author');
    const authorName = decodeXml(extractTagContent(authorBlock, 'name')) || 'Admin';

    // Extract slug from blogger:filename first, then link alternate, then title
    let slug = '';
    const bloggerFilename = extractTagContent(fullEntryStr, 'blogger:filename');
    if (bloggerFilename) {
      const cleanFilename = decodeXml(bloggerFilename).trim();
      const lastSlashIdx = cleanFilename.lastIndexOf('/');
      if (lastSlashIdx !== -1) {
        slug = cleanFilename.substring(lastSlashIdx + 1).replace(/\.html?$/i, '');
      }
    }

    if (!slug) {
      const linkMatch = fullEntryStr.match(/<link[^>]+rel=['"]alternate['"][^>]+href=['"]([^'"]+)['"]/i);
      if (linkMatch) {
        const url = linkMatch[1];
        const lastSlashIdx = url.lastIndexOf('/');
        if (lastSlashIdx !== -1) {
          const filename = url.substring(lastSlashIdx + 1);
          slug = filename.replace(/\.html?$/i, '');
        }
      }
    }
    
    if (!slug) {
      slug = slugify(title);
    }
    
    if (!slug) {
      slug = `post-${index}`;
    }

    // Process category
    const primaryCategory = labels[0] || 'Umum';

    // Extract cover image
    const rawCoverImage = extractFirstImage(htmlBody);

    // Remove first image from body to avoid duplicate rendering (as cover image handles it)
    const cleanHtmlBody = removeFirstImage(htmlBody, rawCoverImage);

    // Scale up all remaining images inside the HTML body to high-res
    const highResHtmlBody = scaleAllHtmlImagesToHighRes(cleanHtmlBody);

    // Wrap tables in <div class="table-wrapper"> for responsive horizontal scrolling
    const responsiveHtmlBody = wrapTablesInResponsiveDiv(highResHtmlBody);

    // Scale up the cover image to high-res
    const coverImage = scaleImageToHighRes(rawCoverImage);

    // Calculate reading time
    const readTime = calculateReadTime(responsiveHtmlBody);

    // Parse sections & TOC using the cleaned responsive body
    const { sections, toc } = parseBodyToSections(responsiveHtmlBody);

    // Extract metadata fields from the content
    const meta = extractDataToc(responsiveHtmlBody, title, labels);

    // Assemble post JSON
    const postJson = {
      id: slug,
      type: 'materi',
      featured: false,
      title: title,
      date: formattedDate,
      author: authorName,
      category: primaryCategory,
      labels: labels,
      readTime: readTime,
      description: extractDescription(responsiveHtmlBody),
      image: coverImage,
      icon: getDefaultIcon(primaryCategory),
      kelas: meta.kelas,
      bab: meta.bab,
      topic: meta.topic,
      jenis: meta.jenis,
      sections: sections,
      toc: toc
    };

    const outputFilePath = path.join(POSTS_DIR, `${slug}.json`);
    fs.writeFileSync(outputFilePath, JSON.stringify(postJson, null, 2), 'utf-8');
    importCount++;
  });

  console.log(`\nImport complete!`);
  console.log(`- Imported: ${importCount} articles`);
  console.log(`- Skipped (Drafts, pages, or comments): ${skippedCount}`);

  // Automatically trigger blog rebuild to compile the new pages
  console.log('\nRunning blog compiler to build pages...');
  try {
    const buildScriptPath = path.join(__dirname, 'build-blog.js');
    if (fs.existsSync(buildScriptPath)) {
      execSync('node build-blog.js', { stdio: 'inherit', cwd: __dirname });
      console.log('Blog compiled successfully with new imported articles!');
    } else {
      console.warn('Warning: build-blog.js was not found. Please compile manually.');
    }
  } catch (err) {
    console.error('Error compiling blog:', err.message);
  }
}

importBlogger();
