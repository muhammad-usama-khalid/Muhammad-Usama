/**
 * Assessment Page — Product popup, variant selection, and add to cart.
 * Vanilla JS only (no jQuery). Built for Ecomexperts hiring test.
 */
(function () {
  'use strict';

  /** Normalize option/value strings for comparison */
  function normalize(value) {
    return String(value || '').trim().toLowerCase();
  }

  /** Find option index by name (Color, Size, etc.) */
  function findOptionIndex(options, names) {
    const targets = names.map(normalize);
    return options.findIndex((name) => targets.includes(normalize(name)));
  }

  /** Assessment popup controller for a grid section */
  class AssessmentPopup {
    constructor(section) {
      this.section = section;
      this.popup = section.querySelector('[data-assessment-popup]');
      this.softJacketVariantId = section.dataset.softJacketVariantId;

      this.imageEl = section.querySelector('[data-assessment-popup-image]');
      this.titleEl = section.querySelector('[data-assessment-popup-title]');
      this.priceEl = section.querySelector('[data-assessment-popup-price]');
      this.descriptionEl = section.querySelector('[data-assessment-popup-description]');
      this.colorWrap = section.querySelector('[data-assessment-popup-color-wrap]');
      this.colorsEl = section.querySelector('[data-assessment-popup-colors]');
      this.sizeWrap = section.querySelector('[data-assessment-popup-size-wrap]');
      this.sizeEl = section.querySelector('[data-assessment-popup-size]');
      this.errorEl = section.querySelector('[data-assessment-popup-error]');
      this.addBtn = section.querySelector('[data-assessment-popup-add]');

      this.product = null;
      this.colorIndex = -1;
      this.sizeIndex = -1;
      this.selectedColor = null;
      this.selectedSize = null;

      this.bindEvents();
    }

    bindEvents() {
      this.section.querySelectorAll('[data-assessment-product-trigger]').forEach((trigger) => {
        trigger.addEventListener('click', () => {
          const handle = trigger.dataset.productHandle;
          const jsonEl = this.section.querySelector(`script[data-product-json="${handle}"]`);
          if (!jsonEl) return;
          this.open(JSON.parse(jsonEl.textContent));
        });
      });

      this.section.querySelectorAll('[data-assessment-popup-close]').forEach((el) => {
        el.addEventListener('click', () => this.close());
      });

      document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && this.popup.classList.contains('is-open')) {
          this.close();
        }
      });

      this.addBtn.addEventListener('click', () => this.addToCart());
    }

    open(product) {
      this.product = product;
      this.errorEl.textContent = '';
      this.selectedColor = null;
      this.selectedSize = null;

      this.titleEl.textContent = product.title;
      this.priceEl.textContent = product.priceFormatted;
      this.descriptionEl.textContent = product.description || '';

      if (product.featuredImage) {
        this.imageEl.src = product.featuredImage;
        this.imageEl.alt = product.title;
      }

      this.colorIndex = findOptionIndex(product.options, ['color', 'colour']);
      this.sizeIndex = findOptionIndex(product.options, ['size']);

      this.renderColorOptions();
      this.renderSizeOptions();
      this.updateSelectedVariant();

      this.popup.hidden = false;
      this.popup.classList.add('is-open');
      document.body.style.overflow = 'hidden';
    }

    close() {
      this.popup.classList.remove('is-open');
      this.popup.hidden = true;
      document.body.style.overflow = '';
    }

    /** Build color pill buttons from product variants */
    renderColorOptions() {
      this.colorsEl.innerHTML = '';

      if (this.colorIndex === -1) {
        this.colorWrap.hidden = true;
        return;
      }

      this.colorWrap.hidden = false;
      const values = [...new Set(this.product.variants.map((v) => v.options[this.colorIndex]))];

      values.forEach((value) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'assessment-popup__color-btn';
        btn.textContent = value;
        btn.dataset.color = value;
        btn.addEventListener('click', () => {
          this.selectedColor = value;
          this.colorsEl.querySelectorAll('.assessment-popup__color-btn').forEach((b) => {
            b.classList.toggle('is-selected', b.dataset.color === value);
          });
          this.updateSelectedVariant();
        });
        this.colorsEl.appendChild(btn);
      });

      if (values.length === 1) {
        this.selectedColor = values[0];
        this.colorsEl.querySelector('.assessment-popup__color-btn')?.classList.add('is-selected');
      }
    }

    /** Build size dropdown from available sizes for selected color */
    renderSizeOptions() {
      this.sizeEl.innerHTML = '<option value="">Choose your size</option>';

      if (this.sizeIndex === -1) {
        this.sizeWrap.hidden = true;
        return;
      }

      this.sizeWrap.hidden = false;
      const sizes = this.getAvailableSizes();
      sizes.forEach((size) => {
        const option = document.createElement('option');
        option.value = size;
        option.textContent = size;
        this.sizeEl.appendChild(option);
      });

      this.sizeEl.onchange = () => {
        this.selectedSize = this.sizeEl.value || null;
        this.updateSelectedVariant();
      };
    }

    getAvailableSizes() {
      return [
        ...new Set(
          this.product.variants
            .filter((variant) => {
              if (this.colorIndex === -1 || !this.selectedColor) return true;
              return variant.options[this.colorIndex] === this.selectedColor;
            })
            .map((variant) => variant.options[this.sizeIndex])
        ),
      ];
    }

    /** Resolve matching variant from current color + size selection */
    getSelectedVariant() {
      if (!this.product?.variants?.length) return null;

      if (this.product.variants.length === 1) {
        return this.product.variants[0];
      }

      return this.product.variants.find((variant) => {
        let match = true;
        if (this.colorIndex !== -1 && this.selectedColor) {
          match = match && variant.options[this.colorIndex] === this.selectedColor;
        }
        if (this.sizeIndex !== -1 && this.selectedSize) {
          match = match && variant.options[this.sizeIndex] === this.selectedSize;
        }
        return match;
      });
    }

    updateSelectedVariant() {
      if (this.sizeIndex !== -1 && this.selectedColor) {
        const currentSize = this.selectedSize;
        this.renderSizeOptions();
        if (currentSize && [...this.sizeEl.options].some((o) => o.value === currentSize)) {
          this.sizeEl.value = currentSize;
          this.selectedSize = currentSize;
        }
      }

      const variant = this.getSelectedVariant();
      if (variant) {
        this.priceEl.textContent = variant.priceFormatted;
      }
    }

    /** Add selected variant to cart via Shopify AJAX API */
    async addToCart() {
      if (this.colorIndex !== -1 && !this.selectedColor) {
        this.errorEl.textContent = 'Please select a color.';
        return;
      }

      if (this.sizeIndex !== -1 && !this.selectedSize) {
        this.errorEl.textContent = 'Please choose your size.';
        return;
      }

      const variant = this.getSelectedVariant();

      if (!variant) {
        this.errorEl.textContent = 'Please select all options.';
        return;
      }

      if (!variant.available) {
        this.errorEl.textContent = 'This variant is sold out.';
        return;
      }

      this.errorEl.textContent = '';
      this.addBtn.classList.add('is-loading');

      try {
        await this.postCartAdd(variant.id);

        // Auto-add Soft Winter Jacket when Color=Black and Size=Medium
        if (this.shouldAddSoftWinterJacket() && this.softJacketVariantId) {
          await this.postCartAdd(this.softJacketVariantId);
        }

        this.close();
        window.location.href = window.routes.cart_url;
      } catch (error) {
        this.errorEl.textContent = error.message || 'Could not add to cart.';
      } finally {
        this.addBtn.classList.remove('is-loading');
      }
    }

    /** Test requirement: Black + Medium triggers Soft Winter Jacket */
    shouldAddSoftWinterJacket() {
      const size = normalize(this.selectedSize);
      const isMedium = size === 'medium' || size === 'm';
      return normalize(this.selectedColor) === 'black' && isMedium;
    }

    postCartAdd(variantId) {
      return fetch(window.routes.cart_add_url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          items: [{ id: Number(variantId), quantity: 1 }],
        }),
      }).then(async (response) => {
        const data = await response.json();
        if (data.status || data.message) {
          throw new Error(data.description || data.message || 'Add to cart failed');
        }
        return data;
      });
    }
  }

  /** Initialize all grid sections on the page */
  function init() {
    document.querySelectorAll('.assessment-grid[data-section-id]').forEach((section) => {
      new AssessmentPopup(section);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
