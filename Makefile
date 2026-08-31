.PHONY: help build up down logs restart clean test

help:
	@echo "Digital Twin - Docker Commands"
	@echo "=============================="
	@echo "make build   - Build all Docker images"
	@echo "make up      - Start all services"
	@echo "make down    - Stop all services"
	@echo "make logs    - View logs from all services"
	@echo "make restart - Restart all services"
	@echo "make clean   - Stop services and remove volumes"
	@echo "make test    - Run tests"
	@echo "make status  - Show service status"

build:
	docker-compose build

up:
	docker-compose up -d
	@echo "Waiting for services to initialize..."
	@sleep 15
	@docker-compose ps

down:
	docker-compose down

logs:
	docker-compose logs -f

restart:
	docker-compose restart

clean:
	docker-compose down -v
	rm -rf spark/checkpoint

test:
	@echo "Testing Kafka connection..."
	docker-compose exec kafka kafka-topics --list --bootstrap-server localhost:9092
	@echo ""
	@echo "Testing PostgreSQL connection..."
	docker-compose exec postgres pg_isready -U postgres
	@echo ""
	@echo "Querying recent data..."
	docker-compose exec postgres psql -U postgres -d air_quality_db -c "SELECT COUNT(*) FROM air_quality_1m;"

status:
	docker-compose ps
	@echo ""
	@echo "Resource usage:"
	docker stats --no-stream
