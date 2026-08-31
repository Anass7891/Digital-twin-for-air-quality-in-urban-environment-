# 🌍 GeoServer Setup Guide

This guide will help you configure GeoServer to serve your air quality data.

## Step 1: Start GeoServer

GeoServer is included in the `docker-compose.yml` and will start automatically.

```cmd
docker-compose up -d geoserver
```

**Wait 2-3 minutes** for GeoServer to fully initialize.

### Access GeoServer Web Interface

Open your browser and go to:
```
http://localhost:8080/geoserver/web
```

**Default credentials:**
- Username: `admin`
- Password: `geoserver`

---

## Step 2: Create Workspace

1. Click **Workspaces** in the left menu
2. Click **Add new workspace**
3. Fill in:
   - **Name:** `airquality`
   - **Namespace URI:** `http://airquality.digitaltwin.local`
   - ✅ Check **Default Workspace**
4. Click **Save**

---

## Step 3: Add PostGIS Data Store

1. Click **Stores** in the left menu
2. Click **Add new Store**
3. Select **PostGIS** under "Vector Data Sources"
4. Fill in the connection details:

### Basic Store Info:
- **Workspace:** `airquality`
- **Data Source Name:** `postgres_airquality`
- **Description:** `PostgreSQL database with air quality data`
- ✅ Check **Enabled**

### Connection Parameters:
- **host:** `postgres`
- **port:** `5432`
- **database:** `air_quality_db`
- **schema:** `public`
- **user:** `postgres`
- **passwd:** `admin`

### Advanced Settings (keep defaults):
- **validate connections:** ✅ Checked
- **Connection timeout:** `20`
- **Max connections:** `10`
- **Min connections:** `1`
- **Evictor run periodicity:** `300`

5. Click **Save**

---

## Step 4: Publish the Sensor Locations Layer

1. After saving the store, you'll see **New Layer** page
2. Find `sensor_locations` in the list
3. Click **Publish**

### Layer Configuration:

#### **Data Tab:**
- **Name:** `sensor_locations`
- **Title:** `Air Quality Sensor Locations`
- **Abstract:** `Real-time air quality monitoring sensor locations with latest readings`

#### **Coordinate Reference Systems:**
- **Native SRS:** `EPSG:4326`
- **Declared SRS:** `EPSG:4326`
- ✅ Check **Force declared**

#### **Bounding Boxes:**
Click **Compute from data** then **Compute from native bounds**

Should show something like:
- Min X: `-7.7`
- Min Y: `33.5`
- Max X: `-6.8`
- Max Y: `34.1`

#### **Publishing Tab:**
Keep defaults

#### **Dimensions Tab:**
Skip (not needed for this layer)

4. Click **Save**

---

## Step 5: Configure Layer Styles (Optional)

### Create Custom Style for Air Quality:

1. Click **Styles** in the left menu
2. Click **Add a new style**
3. **Name:** `air_quality_style`
4. **Workspace:** `airquality`
5. **Format:** `SLD`
6. Paste this SLD XML:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<StyledLayerDescriptor version="1.0.0" xmlns="http://www.opengis.net/sld">
  <NamedLayer>
    <Name>air_quality_sensors</Name>
    <UserStyle>
      <Title>Air Quality Sensors</Title>
      <FeatureTypeStyle>
        <!-- Good (Green) -->
        <Rule>
          <Title>Good (0-12)</Title>
          <ogc:Filter xmlns:ogc="http://www.opengis.net/ogc">
            <ogc:PropertyIsLessThan>
              <ogc:PropertyName>avg_pm25</ogc:PropertyName>
              <ogc:Literal>12</ogc:Literal>
            </ogc:PropertyIsLessThan>
          </ogc:Filter>
          <PointSymbolizer>
            <Graphic>
              <Mark>
                <WellKnownName>circle</WellKnownName>
                <Fill>
                  <CssParameter name="fill">#4CAF50</CssParameter>
                </Fill>
                <Stroke>
                  <CssParameter name="stroke">#FFFFFF</CssParameter>
                  <CssParameter name="stroke-width">2</CssParameter>
                </Stroke>
              </Mark>
              <Size>16</Size>
            </Graphic>
          </PointSymbolizer>
        </Rule>
        
        <!-- Moderate (Yellow) -->
        <Rule>
          <Title>Moderate (12-35)</Title>
          <ogc:Filter xmlns:ogc="http://www.opengis.net/ogc">
            <ogc:And>
              <ogc:PropertyIsGreaterThanOrEqualTo>
                <ogc:PropertyName>avg_pm25</ogc:PropertyName>
                <ogc:Literal>12</ogc:Literal>
              </ogc:PropertyIsGreaterThanOrEqualTo>
              <ogc:PropertyIsLessThan>
                <ogc:PropertyName>avg_pm25</ogc:PropertyName>
                <ogc:Literal>35.4</ogc:Literal>
              </ogc:PropertyIsLessThan>
            </ogc:And>
          </ogc:Filter>
          <PointSymbolizer>
            <Graphic>
              <Mark>
                <WellKnownName>circle</WellKnownName>
                <Fill>
                  <CssParameter name="fill">#FFEB3B</CssParameter>
                </Fill>
                <Stroke>
                  <CssParameter name="stroke">#FFFFFF</CssParameter>
                  <CssParameter name="stroke-width">2</CssParameter>
                </Stroke>
              </Mark>
              <Size>16</Size>
            </Graphic>
          </PointSymbolizer>
        </Rule>
        
        <!-- Unhealthy (Red) -->
        <Rule>
          <Title>Unhealthy (35+)</Title>
          <ogc:Filter xmlns:ogc="http://www.opengis.net/ogc">
            <ogc:PropertyIsGreaterThanOrEqualTo>
              <ogc:PropertyName>avg_pm25</ogc:PropertyName>
              <ogc:Literal>35.4</ogc:Literal>
            </ogc:PropertyIsGreaterThanOrEqualTo>
          </ogc:Filter>
          <PointSymbolizer>
            <Graphic>
              <Mark>
                <WellKnownName>circle</WellKnownName>
                <Fill>
                  <CssParameter name="fill">#F44336</CssParameter>
                </Fill>
                <Stroke>
                  <CssParameter name="stroke">#FFFFFF</CssParameter>
                  <CssParameter name="stroke-width">2</CssParameter>
                </Stroke>
              </Mark>
              <Size>16</Size>
            </Graphic>
          </PointSymbolizer>
        </Rule>
      </FeatureTypeStyle>
    </UserStyle>
  </NamedLayer>
</StyledLayerDescriptor>
```

7. Click **Validate** to check the SLD
8. Click **Save**

### Apply Style to Layer:

1. Go to **Layers** → `sensor_locations`
2. Click on the layer name
3. Go to **Publishing** tab
4. Under **WMS Settings** → **Default Style**, select `air_quality_style`
5. Click **Save**

---

## Step 6: Test the Layer

### WFS GetFeature Request (GeoJSON):

```
http://localhost:8080/geoserver/airquality/ows?
  service=WFS&
  version=1.0.0&
  request=GetFeature&
  typeName=airquality:sensor_locations&
  outputFormat=application/json
```

**Expected:** JSON response with sensor data

### WMS GetMap Request (Image):

```
http://localhost:8080/geoserver/airquality/wms?
  service=WMS&
  version=1.1.0&
  request=GetMap&
  layers=airquality:sensor_locations&
  bbox=-7.7,33.5,-6.8,34.1&
  width=800&
  height=600&
  srs=EPSG:4326&
  format=image/png
```

**Expected:** PNG image showing sensor locations

---

## Step 7: Open the Frontend Application

Now that GeoServer is configured, open the MapLibre application:

```
c:\Digital_twin_project\frontend\index.html
```

**Or serve it with a local web server:**

```cmd
cd c:\Digital_twin_project\frontend
python -m http.server 8000
```

Then open: `http://localhost:8000`

---

## Troubleshooting

### GeoServer not accessible
```cmd
# Check if container is running
docker-compose ps geoserver

# View logs
docker-compose logs geoserver

# Restart
docker-compose restart geoserver
```

### Can't connect to PostgreSQL
- Verify PostgreSQL is running: `docker-compose ps postgres`
- Check connection parameters (host should be `postgres`, not `localhost`)
- Verify database name: `air_quality_db`

### No data showing
- Ensure sensors are running and sending data
- Check if Spark has processed data: `docker-compose logs spark`
- Query database directly:
  ```cmd
  docker-compose exec postgres psql -U postgres -d air_quality_db -c "SELECT * FROM sensor_locations;"
  ```

### Layer not showing in frontend
- Check browser console (F12) for errors
- Verify GeoServer URL is correct in `main.js`
- Ensure CORS is enabled (GeoServer allows it by default)
- Test the WFS URL directly in browser

---

## Advanced Configuration

### Enable CORS (if needed):

1. Edit GeoServer's `web.xml`:
   ```cmd
   docker-compose exec geoserver bash
   vi /usr/local/tomcat/webapps/geoserver/WEB-INF/web.xml
   ```

2. Add CORS filter before `</web-app>`:
   ```xml
   <filter>
     <filter-name>CorsFilter</filter-name>
     <filter-class>org.apache.catalina.filters.CorsFilter</filter-class>
     <init-param>
       <param-name>cors.allowed.origins</param-name>
       <param-value>*</param-value>
     </init-param>
   </filter>
   <filter-mapping>
     <filter-name>CorsFilter</filter-name>
     <url-pattern>/*</url-pattern>
   </filter-mapping>
   ```

3. Restart GeoServer: `docker-compose restart geoserver`

---

## Next Steps

✅ GeoServer is configured  
✅ Layers are published  
✅ Frontend can access data

**Now you can:**
1. 🎨 Customize the map styles
2. 📊 Add more layers (historical data, heatmaps)
3. 🚀 Deploy to production
4. 📱 Create mobile app using the same APIs

---

## Useful URLs

- **GeoServer Web UI:** http://localhost:8080/geoserver/web
- **Layer Preview:** http://localhost:8080/geoserver/airquality/wms?request=GetCapabilities
- **REST API:** http://localhost:8080/geoserver/rest
- **Frontend App:** file:///c:/Digital_twin_project/frontend/index.html

---

**Configuration complete! Your geospatial infrastructure is ready! 🌍🎉**
