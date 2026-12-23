let cvPromise;

function resolveCvInstance(cv) {
    if (!cv) {
        return Promise.reject(new Error("OpenCV failed to load."));
    }
    if (typeof cv.then === "function") {
        return cv;
    }
    if (cv.Mat) {
        return Promise.resolve(cv);
    }
    return new Promise((resolve, reject) => {
        cv.onRuntimeInitialized = () => resolve(cv);
        cv.onAbort = reject;
    });
}

export function loadOpenCV() {
    if (!cvPromise) {
        cvPromise = new Promise((resolve, reject) => {
            if (window.cv) {
                resolveCvInstance(window.cv).then(resolve, reject);
                return;
            }

            const existingScript = document.querySelector('script[data-opencv="true"]');
            if (existingScript) {
                const checkReady = () => {
                    if (window.cv) {
                        resolveCvInstance(window.cv).then(resolve, reject);
                    } else {
                        setTimeout(checkReady, 50);
                    }
                };
                checkReady();
                return;
            }

            const script = document.createElement("script");
            script.src = `${process.env.PUBLIC_URL || ""}/opencv.js`;
            script.async = true;
            script.dataset.opencv = "true";

            script.onload = () => {
                resolveCvInstance(window.cv).then(resolve, reject);
            };

            script.onerror = () => reject(new Error("Failed to load opencv.js"));
            document.body.appendChild(script);
        });
    }

    return cvPromise;
}