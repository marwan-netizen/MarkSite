document.addEventListener('DOMContentLoaded', () => {
    const configForm = document.getElementById('config-form');
    const loadingSpinner = document.getElementById('loading-config');
    const saveConfigBtn = document.getElementById('save-config-btn');
    const buildSiteBtn = document.getElementById('build-site-btn');
    const statusMessage = document.getElementById('status-message');
    const previewFrame = document.getElementById('preview-frame');

    /**
     * يعرض رسالة حالة للمستخدم.
     * @param {string} message - الرسالة المراد عرضها.
     * @param {string} type - نوع الرسالة ('success' أو 'danger').
     */
    function showStatusMessage(message, type) {
        statusMessage.textContent = message;
        statusMessage.className = `alert alert-${type} status-message`;
        statusMessage.style.display = 'block';
        setTimeout(() => {
            statusMessage.style.display = 'none';
        }, 5000); // إخفاء الرسالة بعد 5 ثوانٍ
    }

    /**
     * يحول كائن JavaScript إلى حقول نموذج HTML.
     * @param {object} data - كائن الإعدادات.
     * @param {HTMLElement} container - العنصر الحاوي للنموذج.
     * @param {string} parentKey - المفتاح الأصلي (للكائنات المتداخلة).
     */
    function createFormFields(data, container, parentKey = '') {
        for (const key in data) {
            const fullKey = parentKey ? `${parentKey}.${key}` : key;
            const value = data[key];

            const formGroup = document.createElement('div');
            formGroup.className = 'mb-3';

            const label = document.createElement('label');
            label.htmlFor = fullKey;
            label.className = 'form-label';
            label.textContent = key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());

            if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
                // التعامل مع الكائنات المتداخلة
                const fieldset = document.createElement('fieldset');
                fieldset.className = 'border p-3 rounded';
                const legend = document.createElement('legend');
                legend.className = 'h6';
                legend.textContent = label.textContent;
                fieldset.appendChild(legend);
                createFormFields(value, fieldset, fullKey);
                formGroup.appendChild(fieldset);
            } else if (Array.isArray(value)) {
                // التعامل مع المصفوفات (مثل حقول التنقل)
                const fieldset = document.createElement('fieldset');
                fieldset.className = 'border p-3 rounded';
                const legend = document.createElement('legend');
                legend.className = 'h6';
                legend.textContent = label.textContent;
                fieldset.appendChild(legend);

                value.forEach((item, index) => {
                    const itemGroup = document.createElement('div');
                    itemGroup.className = 'mb-2 p-2 border rounded';
                    createFormFields(item, itemGroup, `${fullKey}.${index}`);
                    fieldset.appendChild(itemGroup);
                });

                formGroup.appendChild(fieldset);
            } else {
                // التعامل مع القيم البسيطة (سلاسل نصية، أرقام، منطقية)
                const input = document.createElement('input');
                input.type = 'text';
                input.className = 'form-control';
                input.id = fullKey;
                input.name = fullKey;
                input.value = value;
                formGroup.appendChild(label);
                formGroup.appendChild(input);
            }

            container.appendChild(formGroup);
        }
    }

    /**
     * يجمع بيانات النموذج في كائن JavaScript.
     * @returns {object} كائن الإعدادات المجمع.
     */
    function getFormData() {
        const formData = new FormData(configForm);
        const result = {};

        formData.forEach((value, key) => {
            const keys = key.split('.');
            let current = result;
            keys.forEach((k, index) => {
                if (index === keys.length - 1) {
                    current[k] = value;
                } else {
                    if (!current[k] || typeof current[k] !== 'object') {
                         // تحقق مما إذا كان المفتاح التالي هو رقم (للتعامل مع المصفوفات)
                        current[k] = isNaN(parseInt(keys[index + 1], 10)) ? {} : [];
                    }
                    current = current[k];
                }
            });
        });

        // تحويل الكائنات الشبيهة بالمصفوفات إلى مصفوفات حقيقية
        function convertArrayLikeObjects(obj) {
            for (const key in obj) {
                if (typeof obj[key] === 'object' && obj[key] !== null) {
                    if (Array.isArray(obj[key])) {
                        obj[key] = Object.values(obj[key]);
                    }
                    convertArrayLikeObjects(obj[key]);
                }
            }
        }

        convertArrayLikeObjects(result);
        return result;
    }

    /**
     * يقوم بتحميل الإعدادات من الخادم ويعرضها في النموذج.
     */
    async function loadConfig() {
        try {
            const response = await fetch('/api/config');
            if (!response.ok) throw new Error('فشل تحميل الإعدادات.');

            const config = await response.json();
            configForm.innerHTML = ''; // مسح الحقول الموجودة
            createFormFields(config, configForm);
            loadingSpinner.style.display = 'none';
        } catch (error) {
            loadingSpinner.innerHTML = `<p class="text-danger">${error.message}</p>`;
            showStatusMessage(error.message, 'danger');
        }
    }

    // معالج حدث النقر على زر حفظ الإعدادات
    saveConfigBtn.addEventListener('click', async () => {
        const configData = getFormData();
        try {
            const response = await fetch('/api/config', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(configData),
            });
            const result = await response.json();
            if (!response.ok) throw new Error(result.error || 'فشل حفظ الإعدادات.');

            showStatusMessage('تم حفظ الإعدادات بنجاح!', 'success');
        } catch (error) {
            showStatusMessage(error.message, 'danger');
        }
    });

    // معالج حدث النقر على زر بناء الموقع
    buildSiteBtn.addEventListener('click', async () => {
        showStatusMessage('جاري بناء الموقع...', 'info');
        buildSiteBtn.disabled = true;
        try {
            const response = await fetch('/api/build', { method: 'POST' });
            const result = await response.json();
            if (!response.ok) throw new Error(result.error || 'فشل بناء الموقع.');

            showStatusMessage('تم بناء الموقع بنجاح! سيتم تحديث المعاينة.', 'success');
            // إعادة تحميل المعاينة لإظهار التغييرات
            previewFrame.src = '/site/?timestamp=' + new Date().getTime();
        } catch (error) {
            showStatusMessage(error.message, 'danger');
        } finally {
            buildSiteBtn.disabled = false;
        }
    });

    // تحميل الإعدادات عند بدء التشغيل
    loadConfig();
});
