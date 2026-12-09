export default function sheetParser(file) {
    return new Promise((resolve, reject) => {
        if (!file) {
            return resolve(undefined);
        };

        const reader = new FileReader();
        reader.onload = (event) => {
            try {
                const data = new Uint8Array(event.target.result);
                const workbook = XLSX.read(data, { type: 'array' });
                const worksheet = workbook.Sheets['Page 1'];

                resolve(XLSX.utils.sheet_to_json(worksheet, { range: 1 }));
            }
            catch (error) {
                reject(error);
            };
        };

        reader.onerror = (error) => reject(error);

        reader.readAsArrayBuffer(file);
    });
};