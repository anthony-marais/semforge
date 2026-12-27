FROM python:3.12-slim
WORKDIR /app
RUN pip install --no-cache-dir uv
COPY pyproject.toml /app/pyproject.toml
COPY src /app/src
COPY packs /app/packs
COPY dbt /app/dbt
COPY migrations /app/migrations
RUN uv pip install --system fastapi 'uvicorn[standard]' 'psycopg[binary]' pyarrow duckdb pydantic pydantic-settings 'pyjwt[crypto]' cryptography httpx boto3 python-multipart pyyaml orjson dbt-core dbt-duckdb pymysql pypdf
ENV PYTHONPATH=/app/src
EXPOSE 8080
CMD ["uvicorn", "data_plane.app:app", "--host", "0.0.0.0", "--port", "8080"]
