document.addEventListener('DOMContentLoaded', () => {
    const navToggle = document.getElementById('nav-toggle');
    const navLinks = document.getElementById('nav-links');

    if (navToggle && navLinks) {
        navToggle.addEventListener('click', () => {
            navLinks.classList.toggle('active');
            
            // Toggle hamburger icon between bars and xmark
            const icon = navToggle.querySelector('i');
            if (icon) {
                if (icon.classList.contains('fa-bars')) {
                    icon.classList.remove('fa-bars');
                    icon.classList.add('fa-xmark');
                } else {
                    icon.classList.remove('fa-xmark');
                    icon.classList.add('fa-bars');
                }
            }
        });

        // Close menu when clicking on a nav link
        const links = navLinks.querySelectorAll('a');
        links.forEach(link => {
            link.addEventListener('click', () => {
                navLinks.classList.remove('active');
                const icon = navToggle.querySelector('i');
                if (icon) {
                    icon.classList.remove('fa-xmark');
                    icon.classList.add('fa-bars');
                }
            });
        });
    }

    // Back to Top Button
    const backToTopBtn = document.getElementById('back-to-top');
    if (backToTopBtn) {
        window.addEventListener('scroll', () => {
            if (window.scrollY > 300) {
                backToTopBtn.classList.add('visible');
            } else {
                backToTopBtn.classList.remove('visible');
            }
        });

        backToTopBtn.addEventListener('click', () => {
            window.scrollTo({
                top: 0,
                behavior: 'smooth'
            });
        });
    }

    // Inline TOC Collapsible Toggle
    const inlineTocTrigger = document.getElementById('inline-toc-trigger');
    const inlineTocContent = document.getElementById('inline-toc-content');
    if (inlineTocTrigger && inlineTocContent) {
        inlineTocTrigger.addEventListener('click', () => {
            const isExpanded = inlineTocTrigger.getAttribute('aria-expanded') === 'true';
            inlineTocTrigger.setAttribute('aria-expanded', !isExpanded);
            inlineTocTrigger.classList.toggle('active');
            
            if (!isExpanded) {
                inlineTocContent.style.maxHeight = inlineTocContent.scrollHeight + 'px';
            } else {
                inlineTocContent.style.maxHeight = '0px';
            }
        });
        
        // Close collapsible TOC when a section link is clicked on mobile
        const inlineTocLinks = inlineTocContent.querySelectorAll('a');
        inlineTocLinks.forEach(link => {
            link.addEventListener('click', () => {
                inlineTocTrigger.setAttribute('aria-expanded', 'false');
                inlineTocTrigger.classList.remove('active');
                inlineTocContent.style.maxHeight = '0px';
            });
        });
    }
});
