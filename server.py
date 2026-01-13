import yaml
import os
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from generator import StaticSiteGenerator

# Create static directories on startup if they don't exist
os.makedirs("site", exist_ok=True)
os.makedirs("frontend", exist_ok=True)

app = FastAPI()

@app.get("/")
async def read_index():
    return FileResponse('frontend/index.html')

@app.get("/api/config")
def get_config():
    try:
        with open("config.yaml", "r", encoding="utf-8") as f:
            config_data = yaml.safe_load(f)
        return JSONResponse(content=config_data)
    except FileNotFoundError:
        return JSONResponse(content={"error": "config.yaml not found"}, status_code=404)
    except Exception as e:
        return JSONResponse(content={"error": str(e)}, status_code=500)

@app.post("/api/config")
async def update_config(request: Request):
    try:
        new_config = await request.json()
        with open("config.yaml", "w", encoding="utf-8") as f:
            yaml.dump(new_config, f, allow_unicode=True)
        return JSONResponse(content={"message": "Configuration updated successfully"})
    except Exception as e:
        return JSONResponse(content={"error": str(e)}, status_code=500)

@app.post("/api/build")
def build_site():
    try:
        # We can call the generator directly
        with open("config.yaml", 'r', encoding='utf-8') as f:
            config = yaml.safe_load(f)
            template = config.get('template', 'default')

        generator = StaticSiteGenerator(
            input_dir='content',
            output_dir='site',
            config_file='config.yaml',
            template=template
        )
        generator.build()
        return JSONResponse(content={"message": "Site built successfully"})
    except Exception as e:
        import traceback
        traceback.print_exc()
        return JSONResponse(content={"error": str(e)}, status_code=500)

# Mount static directories. Note: The order is important.
# More specific paths should come before general paths.
app.mount("/site", StaticFiles(directory="site", html=True), name="site")
app.mount("/", StaticFiles(directory="frontend", html=True), name="frontend")
